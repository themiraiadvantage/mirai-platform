import {
  BadRequestException,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { AuthRequest } from "../auth/auth.guard";
import { activityActor, recordActivity } from "../activity/record-activity";
import { resolveStaffPermissions } from "../auth/staff-permissions";
import { PrismaService } from "../database/prisma.service";
import { Prisma } from "../generated/prisma/client";
import { parse } from "../property/property.validation";
import { config } from "../config";
import { FlutterwaveService } from "./flutterwave.service";

export const catalogueReference = /^MIRAI-ACCESS-[a-f0-9]{32}$/;
const TERMS = "annual-catalogue-v1";
const FEE = 3000000n;
const include = { user: { select: { id: true, name: true, email: true } } } as const;
type Payment = Prisma.CataloguePaymentGetPayload<{ include: typeof include }>;

function present(row: Payment, admin = false) {
  return {
    id: row.id,
    reference: row.reference,
    amount: Number(row.amountKobo) / 100,
    mode: row.mode,
    status:
      row.status === "PENDING" && row.checkoutExpiresAt <= new Date() ? "EXPIRED" : row.status,
    paidAt: row.paidAt,
    startsAt: row.startsAt,
    expiresAt: row.expiresAt,
    createdAt: row.createdAt,
    checkoutExpiresAt: row.checkoutExpiresAt,
    authorizationUrl:
      row.status === "PENDING" && row.checkoutExpiresAt > new Date() ? row.authorizationUrl : null,
    ...(admin ? { buyer: row.user } : {}),
  };
}

@Injectable()
export class CatalogueAccessService {
  constructor(
    private readonly db: PrismaService,
    private readonly flutterwave: FlutterwaveService,
  ) {}

  private write<T>(work: (tx: Prisma.TransactionClient) => Promise<T>) {
    return this.db.$transaction(
      async (tx) => {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(461992014)`;
        return work(tx);
      },
      { timeout: 30000 },
    );
  }

  async active(userId: string, tx: Prisma.TransactionClient = this.db) {
    return tx.cataloguePayment.findFirst({
      where: {
        userId,
        status: { in: ["SUCCESS", "PARTIAL"] },
        startsAt: { lte: new Date() },
        expiresAt: { gt: new Date() },
      },
      orderBy: { expiresAt: "desc" },
      include,
    });
  }
  async require(userId: string) {
    if (!(await this.active(userId)))
      throw new ForbiddenException({
        message: "Activate annual access to view all plots and their details.",
        code: "CATALOGUE_ACCESS_REQUIRED",
      });
  }
  async status(userId: string) {
    const active = await this.active(userId);
    return {
      active: !!active,
      amount: Number(FEE) / 100,
      months: 12,
      termsVersion: TERMS,
      startsAt: active?.startsAt ?? null,
      expiresAt: active?.expiresAt ?? null,
    };
  }
  async checkout(userId: string, body: unknown) {
    parse(z.object({ accepted: z.literal(true), termsVersion: z.literal(TERMS) }).strict(), body);
    const active = await this.active(userId);
    if (active) return { active: true, authorizationUrl: null };
    this.flutterwave.assertConfigured();
    const record = await this.write(async (tx) => {
      const user = await tx.user.findUniqueOrThrow({ where: { id: userId } });
      if (user.staffRole || !user.emailVerifiedAt)
        throw new ForbiddenException("Use a verified buyer account.");
      if (await this.active(userId, tx)) return null;
      await tx.cataloguePayment.updateMany({
        where: { userId, status: "PENDING", checkoutExpiresAt: { lte: new Date() } },
        data: { status: "EXPIRED" },
      });
      const pending = await tx.cataloguePayment.findFirst({
        where: { userId, status: "PENDING" },
        include,
      });
      return (
        pending ??
        tx.cataloguePayment.create({
          data: {
            userId,
            amountKobo: FEE,
            mode: config.FLW_MODE,
            reference: `MIRAI-ACCESS-${randomUUID().replaceAll("-", "")}`,
            checkoutExpiresAt: new Date(Date.now() + 20 * 60000),
          },
          include,
        })
      );
    });
    if (!record) return { active: true, authorizationUrl: null };
    const authorizationUrl = await this.db.$transaction(
      async (tx) => {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${record.reference}, 0))`;
        const current = await tx.cataloguePayment.findUniqueOrThrow({ where: { id: record.id } });
        if (current.status !== "PENDING") return null;
        if (current.authorizationUrl) return current.authorizationUrl;
        const url = await this.flutterwave.initialize(
          record.user.email,
          Number(record.amountKobo),
          record.reference,
          "annual_catalogue_access",
        );
        await tx.cataloguePayment.update({
          where: { id: record.id },
          data: { authorizationUrl: url },
        });
        return url;
      },
      { timeout: 26000 },
    );
    return { active: false, authorizationUrl };
  }
  async verify(userId: string | null, input: unknown, admin = false) {
    const reference = parse(z.string().regex(catalogueReference), input);
    if (admin) await this.staff(userId!);
    const row = await this.db.cataloguePayment.findUnique({ where: { reference }, include });
    if (!row || (userId && !admin && row.userId !== userId)) {
      if (!userId) return null;
      throw new NotFoundException("Access payment not found.");
    }
    if (row.status === "SUCCESS") return present(row, admin);
    const result = await this.flutterwave.verify(reference, row.user.email, row.amountKobo);
    if (
      result.reference !== reference ||
      !Number.isSafeInteger(result.amount) ||
      BigInt(result.amount) !== row.amountKobo ||
      result.currency !== "NGN" ||
      result.domain !== row.mode ||
      (config.FLW_MODE === "live" &&
        result.customer?.email?.toLowerCase() !== row.user.email.toLowerCase())
    )
      throw new BadRequestException("Payment details do not match your annual access checkout.");
    return this.write(async (tx) => {
      const current = await tx.cataloguePayment.findUniqueOrThrow({
        where: { reference },
        include,
      });
      if (current.status === "SUCCESS") return present(current, admin);
      if (result.status !== "success") {
        if (["failed", "abandoned", "reversed"].includes(result.status))
          return present(
            await tx.cataloguePayment.update({
              where: { reference },
              data: { status: "FAILED" },
              include,
            }),
            admin,
          );
        return present(current, admin);
      }
      if (result.id == null || !result.paid_at || !Number.isFinite(Date.parse(result.paid_at)))
      throw new BadRequestException("Flutterwave has not returned a confirmed payment date.");
      const paidAt = new Date(result.paid_at);
      const existing = await this.active(row.userId, tx);
      const startsAt =
        existing?.expiresAt && existing.expiresAt > paidAt ? existing.expiresAt : paidAt;
      const expiresAt = new Date(startsAt);
      const month = expiresAt.getUTCMonth();
      expiresAt.setUTCFullYear(expiresAt.getUTCFullYear() + 1);
      if (expiresAt.getUTCMonth() !== month) expiresAt.setUTCDate(0);
      const saved = await tx.cataloguePayment.update({
        where: { reference },
        data: { status: "SUCCESS", providerId: String(result.id), paidAt, startsAt, expiresAt },
        include,
      });
      await tx.buyerNotification.create({
        data: {
          userId: row.userId,
          title: "Your annual plot access is active",
          body: "Explore all published plots, brochures, maps and listing details for one year.",
          href: "/dashboard/explore",
        },
      });
      await recordActivity(tx, await activityActor(tx, row.userId), {
        category: "PAYMENTS",
        action: "Annual catalogue access activated",
        targetId: row.id,
        targetLabel: row.user.name,
        detail: `${reference} · NGN 30,000 · 12 months`,
      });
      return present(saved, admin);
    });
  }
  private async staff(userId: string, readAccess = false) {
    const user = await this.db.user.findUniqueOrThrow({ where: { id: userId } });
    const permissions = resolveStaffPermissions(user);
    if (!permissions.includes("payments") && !(readAccess && permissions.includes("purchases")))
      throw new ForbiddenException();
  }
  async list(userId: string, cursor?: string, admin = false) {
    if (admin) await this.staff(userId, true);
    const where = { ...(!admin ? { userId } : {}), instalments: { none: {} } };
    if (cursor && !(await this.db.cataloguePayment.findFirst({ where: { ...where, id: cursor } })))
      throw new NotFoundException("Access payment not found.");
    const [rows, total, paid, active] = await Promise.all([
      this.db.cataloguePayment.findMany({
        where,
        include,
        take: 11,
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      }),
      this.db.cataloguePayment.count({ where }),
      this.db.cataloguePayment.aggregate({
        where: { ...where, status: "SUCCESS" },
        _sum: { amountKobo: true },
      }),
      this.db.user.count({
        where: {
          ...(!admin ? { id: userId } : {}),
          cataloguePayments: {
            some: {
              status: { in: ["SUCCESS", "PARTIAL"] },
              startsAt: { lte: new Date() },
              expiresAt: { gt: new Date() },
            },
          },
        },
      }),
    ]);
    return {
      items: rows.slice(0, 10).map((r) => present(r, admin)),
      total,
      paid: Number(paid._sum.amountKobo ?? 0n) / 100,
      active,
      nextCursor: rows.length > 10 ? rows[9].id : null,
    };
  }
}

@Injectable()
export class CatalogueAccessGuard implements CanActivate {
  constructor(private readonly access: CatalogueAccessService) {}
  async canActivate(context: ExecutionContext) {
    const { auth } = context.switchToHttp().getRequest<AuthRequest>();
    await this.access.require(auth.user.id);
    return true;
  }
}
