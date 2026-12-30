import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { z } from "zod";
import { PrismaService } from "../database/prisma.service";
import { Prisma } from "../generated/prisma/client";
import { resolveStaffPermissions } from "../auth/staff-permissions";
import { recordActivity } from "../activity/record-activity";
import { parse } from "./property.validation";
import { markupKobo, monthlySchedule, transactionTotalKobo } from "../payments/pricing";

const include = {
  user: { select: { id: true, name: true, email: true } },
  plot: { select: { id: true, code: true, title: true, location: true } },
  instalments: { orderBy: { number: "asc" as const }, include: { payments: { where: { status: { in: ["PENDING", "SUCCESS", "REVIEW_REQUIRED"] } }, orderBy: { createdAt: "desc" as const } } } },
} satisfies Prisma.FencingRequestInclude;
const pageInput = z.object({ cursor: z.string().uuid().optional() }).strict();
const requestInput = z
  .object({
    plotId: z.string().uuid().optional(),
    siteLocation: z.string().trim().max(300).default(""),
    service: z.enum(["BOTH", "FENCING", "TAGGING"]),
    notes: z.string().trim().max(2000).default(""),
  })
  .strict();
const actionInput = z.discriminatedUnion("action", [
  z
    .object({
      action: z.literal("quote"),
      version: z.number().int().positive(),
      amount: z.number().positive().max(1e10).multipleOf(0.01),
      scope: z.string().trim().min(5).max(3000),
    })
    .strict(),
  z
    .object({
      action: z.enum(["accept", "cancel", "start", "complete"]),
      version: z.number().int().positive(),
    })
    .strict(),
]);
export function fencingQuote(amount: number) {
  const baseKobo = BigInt(Math.round(amount * 100));
  const bufferKobo = (baseKobo * 30n + 50n) / 100n;
  return { baseKobo, bufferKobo, totalKobo: transactionTotalKobo(baseKobo + bufferKobo) };
}
function present(
  row: Prisma.FencingRequestGetPayload<{ include: typeof include }>,
  admin: boolean,
) {
  const { baseKobo, bufferKobo, totalKobo, user, instalments, ...record } = row;
  return {
    ...record,
    base: baseKobo == null ? null : Number(baseKobo) / 100,
    buffer: bufferKobo == null ? null : Number(bufferKobo) / 100,
    total: totalKobo == null ? null : Number(totalKobo) / 100,
    markup: baseKobo == null || bufferKobo == null || totalKobo == null ? null : Number(totalKobo - baseKobo - bufferKobo) / 100,
    instalments: instalments.map((i) => ({ id: i.id, number: i.number, dueAt: i.dueAt, amount: Number(i.amountKobo) / 100,
      status: i.payments[0]?.status ?? "OUTSTANDING" })),
    ...(admin ? { buyer: user } : {}),
  };
}
@Injectable()
export class FencingService {
  constructor(private readonly db: PrismaService) {}
  private check(
    user: {
      staffRole: Prisma.UserGetPayload<{}>["staffRole"];
      staffActive: boolean;
      staffPermissions: string[];
      emailVerifiedAt: Date | null;
    },
    admin: boolean,
  ) {
    if (
      admin
        ? !resolveStaffPermissions(user).includes("fencing-tagging")
        : !!user.staffRole || !user.emailVerifiedAt
    )
      throw new ForbiddenException("This service is not available to your account.");
  }
  private eligibleWhere(userId: string): Prisma.PropertyPlotWhereInput {
    return {
      landPurchases: { some: { userId } },
    };
  }
  async plots(userId: string) {
    this.check(await this.db.user.findUniqueOrThrow({ where: { id: userId } }), false);
    return {
      items: await this.db.propertyPlot.findMany({
        where: this.eligibleWhere(userId),
        select: { id: true, code: true, title: true, location: true },
        orderBy: { code: "asc" },
      }),
    };
  }
  async list(userId: string, query: unknown, admin = false) {
    this.check(await this.db.user.findUniqueOrThrow({ where: { id: userId } }), admin);
    const { cursor } = parse(pageInput, query);
    const where = admin ? {} : { userId };
    if (cursor && !(await this.db.fencingRequest.findFirst({ where: { ...where, id: cursor } })))
      throw new NotFoundException("Service request not found.");
    const [rows, total] = await Promise.all([
      this.db.fencingRequest.findMany({
        where,
        include,
        take: 11,
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      }),
      this.db.fencingRequest.count({ where }),
    ]);
    return {
      items: rows.slice(0, 10).map((row) => present(row, admin)),
      total,
      nextCursor: rows.length > 10 ? rows[9].id : null,
    };
  }
  async create(userId: string, body: unknown) {
    const data = parse(requestInput, body);
    return this.db.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(461992014)`;
      const actor = await tx.user.findUniqueOrThrow({ where: { id: userId } });
      this.check(actor, false);
      const plot = data.plotId
        ? await tx.propertyPlot.findFirst({
            where: { id: data.plotId, ...this.eligibleWhere(userId) },
          })
        : null;
      if (data.plotId && !plot)
        throw new ForbiddenException("Choose a plot from your individual purchases.");
      if (
        plot &&
        (await tx.fencingRequest.findFirst({
          where: { userId, plotId: plot.id, status: { notIn: ["COMPLETED", "CANCELLED"] } },
        }))
      )
        throw new ConflictException(
          "You already have an open fencing or tagging request for this plot.",
        );
      const row = await tx.fencingRequest.create({ data: { ...data, userId }, include });
      await recordActivity(tx, actor, {
        category: "PLOTS",
        action: "Fencing & tagging requested",
        targetId: row.id,
        targetLabel: plot?.code || data.siteLocation || "Fencing & tagging request",
        detail: `${actor.name} requested ${data.service.toLowerCase()} service.`,
      });
      return present(row, false);
    });
  }
  async update(userId: string, id: string, body: unknown, admin = false) {
    const data = parse(actionInput, body);
    return this.db.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(461992014)`;
      const actor = await tx.user.findUniqueOrThrow({ where: { id: userId } });
      this.check(actor, admin);
      const row = await tx.fencingRequest.findFirst({
        where: { id, ...(!admin ? { userId } : {}) },
        include,
      });
      if (!row) throw new NotFoundException("Service request not found.");
      if (row.version !== data.version)
        throw new ConflictException(
          "This request has changed. Refresh and review it before continuing.",
        );
      let patch: Prisma.FencingRequestUpdateInput;
      let action: string;
      if (data.action === "quote" && admin && ["REQUESTED", "QUOTED"].includes(row.status)) {
        patch = { ...fencingQuote(data.amount), scope: data.scope, status: "QUOTED" };
        action = "Quote ready for review";
      } else if (data.action === "accept" && !admin && row.status === "QUOTED") {
        if (!row.totalKobo || row.totalKobo < 12n) throw new BadRequestException("Invalid quote total.");
        await tx.fencingInstalment.createMany({
          data: monthlySchedule(row.totalKobo, 12, new Date()).map((i) => ({ ...i, requestId: id })),
        });
        patch = { status: "ACCEPTED", acceptedAt: new Date() };
        action = "Quote approved by buyer";
      } else if (
        data.action === "cancel" &&
        ["REQUESTED", "QUOTED", ...(admin ? ["ACCEPTED"] : [])].includes(row.status)
      ) {
        patch = { status: "CANCELLED" };
        action = "Service request cancelled";
      } else if (data.action === "start" && admin && row.status === "ACCEPTED") {
        patch = { status: "IN_PROGRESS" };
        action = "Work started";
      } else if (data.action === "complete" && admin && row.status === "IN_PROGRESS") {
        patch = { status: "COMPLETED" };
        action = "Work completed";
      } else throw new BadRequestException("This action is not available at the current stage.");
      const saved = await tx.fencingRequest.update({
        where: { id },
        data: { ...patch, version: { increment: 1 } },
        include,
      });
      if (admin)
        await tx.buyerNotification.create({
          data: {
            userId: row.userId,
            title: `Fencing & tagging: ${action.toLowerCase()}`,
            body: `${row.plot?.code || row.siteLocation || "Your service request"}: ${action}. Open Fencing & Tagging to view the details.`,
            href: "/dashboard/fencing-tagging",
          },
        });
      await recordActivity(tx, actor, {
        category: "PLOTS",
        action: `Fencing & tagging: ${action.toLowerCase()}`,
        targetId: id,
        targetLabel: row.plot?.code || row.siteLocation || "Fencing & tagging request",
        detail: action,
      });
      return present(saved, admin);
    });
  }
}
