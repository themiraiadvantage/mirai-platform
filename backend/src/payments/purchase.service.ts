import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { z } from "zod";
import { activityActor, recordActivity } from "../activity/record-activity";
import { resolveStaffPermissions } from "../auth/staff-permissions";
import { PrismaService } from "../database/prisma.service";
import { Prisma } from "../generated/prisma/client";
import { parse } from "../property/property.validation";
import { CatalogueAccessService } from "./catalogue-access.service";

export const purchaseInclude = {
  reservation: {
    include: { plot: { select: { code: true, title: true, location: true, state: true } } },
  },
  document: { select: { id: true, name: true } },
  instalments: {
    orderBy: { number: "asc" },
    include: {
      payments: {
        where: { status: { in: ["SUCCESS", "PENDING", "REVIEW_REQUIRED"] } },
        orderBy: { createdAt: "desc" },
      },
    },
  },
} satisfies Prisma.PlotPurchaseInclude;

const planInput = z
  .object({
    plan: z.enum(["Outright", "3mo", "6mo"]),
    firstDue: z.string().date(),
  })
  .strict();
const allocationInput = z.object({ documentId: z.string().uuid() }).strict();

export function paymentRecord(p: {
  reference: string;
  status: string;
  amountKobo: bigint;
  paidAt: Date | null;
  authorizationUrl: string | null;
}) {
  return {
    reference: p.reference,
    amount: Number(p.amountKobo) / 100,
    status: p.status,
    paidAt: p.paidAt,
    authorizationUrl: p.status === "PENDING" ? p.authorizationUrl : null,
  };
}

function purchaseRecord(row: Prisma.PlotPurchaseGetPayload<{ include: typeof purchaseInclude }>) {
  const instalments = row.instalments.map((i) => ({
    id: i.id,
    number: i.number,
    amount: Number(i.amountKobo) / 100,
    dueAt: i.dueAt,
    payment: i.payments.length
      ? paymentRecord(i.payments.find((p) => p.status === "SUCCESS") ?? i.payments[0])
      : null,
  }));
  const total = Number(row.instalments.reduce((sum, i) => sum + i.amountKobo, 0n)) / 100;
  const paid =
    Number(
      row.instalments.reduce(
        (sum, i) => sum + (i.payments.some((p) => p.status === "SUCCESS") ? i.amountKobo : 0n),
        0n,
      ),
    ) / 100;
  const stage = row.allocatedAt
    ? "Complete"
    : instalments.every((i) => i.payment?.status === "SUCCESS")
      ? "Documentation"
      : "Payment";
  return {
    id: row.id,
    plan: row.plan,
    plot: row.reservation.plot,
    reservationId: row.reservationId,
    allocatedAt: row.allocatedAt,
    document: row.document,
    stage,
    total,
    paid,
    instalments,
  };
}

@Injectable()
export class PurchaseService {
  constructor(
    private readonly db: PrismaService,
    private readonly access: CatalogueAccessService,
  ) {}

  async start(actorId: string, body: unknown) {
    const input = parse(
      z
        .object({
          email: z
            .string()
            .trim()
            .email()
            .transform((value) => value.toLowerCase()),
          plotCode: z.string().trim().min(3).max(30),
        })
        .strict(),
      body,
    );
    return this.db.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(461992014)`;
      await this.staff(tx, actorId);
      const buyer = await tx.user.findFirst({
        where: { email: input.email, staffRole: null, emailVerifiedAt: { not: null } },
      });
      if (!buyer)
        throw new NotFoundException("A verified buyer account with this email was not found.");
      const access = await this.access.active(buyer.id, tx);
      if (!access) throw new BadRequestException("The buyer needs active annual catalogue access.");
      const plot = await tx.propertyPlot.findUnique({ where: { code: input.plotCode } });
      if (!plot || plot.publication !== "Published" || plot.availability !== "Available")
        throw new ConflictException("Choose an available published plot.");
      const existing = await tx.plotReservation.count({
        where: { plotId: plot.id, status: { in: ["PENDING", "ACTIVE"] } },
      });
      const partnership = await tx.coMatch.count({
        where: { plotId: plot.id, status: { in: ["PROPOSED", "ACTIVE", "ALLOCATED"] } },
      });
      if (existing || partnership)
        throw new ConflictException("This plot already has a purchase or partnership in progress.");
      const row = await tx.plotReservation.create({
        data: {
          userId: buyer.id,
          plotId: plot.id,
          status: "ACTIVE",
          amountKobo: 0n,
          accessMonths: 12,
          termsVersion: "purchase-agreement-v1",
          acceptedAt: new Date(),
          checkoutExpiresAt: new Date(),
          accessExpiresAt: access.expiresAt,
          snapshot: {
            code: plot.code,
            title: plot.title,
            price: plot.price.toString(),
            legalFee: plot.legalFee.toString(),
            surveyFee: plot.surveyFee.toString(),
            documentationFee: plot.documentationFee.toString(),
            plans: (plot.details as { plans?: string[] }).plans ?? [],
          },
        },
      });
      await tx.propertyPlot.update({
        where: { id: plot.id },
        data: { availability: "Reserved", version: { increment: 1 } },
      });
      await this.update(tx, actorId, buyer.id, row.id, plot.code, "Purchase started by MIRAI");
      return { id: row.id, code: plot.code };
    });
  }

  private async staff(tx: Prisma.TransactionClient, id: string) {
    const user = await tx.user.findUniqueOrThrow({ where: { id } });
    if (!resolveStaffPermissions(user).includes("reservations")) throw new ForbiddenException();
  }

  async list(userId: string, cursor?: string) {
    const where = { reservation: { userId } };
    if (cursor && !(await this.db.plotPurchase.findFirst({ where: { ...where, id: cursor } })))
      throw new NotFoundException("Purchase record not found.");
    const [rows, total, completed] = await Promise.all([
      this.db.plotPurchase.findMany({
        where,
        include: purchaseInclude,
        take: 31,
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      }),
      this.db.plotPurchase.count({ where }),
      this.db.plotPurchase.count({ where: { ...where, allocatedAt: { not: null } } }),
    ]);
    const scope = { purchase: { reservation: { userId } } };
    const [next, paid] = await Promise.all([
      this.db.purchaseInstalment.findFirst({
        where: { ...scope, payments: { none: { status: "SUCCESS" } } },
        orderBy: [{ dueAt: "asc" }, { id: "asc" }],
        include: { purchase: { include: { reservation: { include: { plot: true } } } } },
      }),
      this.db.buyerPayment.aggregate({
        where: { userId, instalmentId: { not: null }, status: "SUCCESS" },
        _sum: { amountKobo: true },
      }),
    ]);
    return {
      items: rows.slice(0, 30).map(purchaseRecord),
      total,
      completed,
      nextCursor: rows.length > 30 ? rows[29].id : null,
      paid: Number(paid._sum.amountKobo || 0n) / 100,
      next: next
        ? {
            dueAt: next.dueAt,
            amount: Number(next.amountKobo) / 100,
            code: next.purchase.reservation.plot.code,
          }
        : null,
    };
  }

  async detail(userId: string, code: string) {
    const row = await this.db.plotPurchase.findFirst({
      where: { reservation: { userId, plot: { code } } },
      include: purchaseInclude,
    });
    if (!row) throw new NotFoundException("Purchase record not found.");
    return purchaseRecord(row);
  }

  async staffDetail(actorId: string, reservationId: string) {
    await this.staff(this.db, actorId);
    const row = await this.db.plotReservation.findUnique({
      where: { id: reservationId },
      include: { plot: true, purchase: { include: purchaseInclude } },
    });
    if (!row) throw new NotFoundException("Reservation not found.");
    const record = row.purchase ? purchaseRecord(row.purchase) : null;
    const documents =
      record?.stage === "Documentation"
        ? await this.db.plotAsset.findMany({
            where: {
              plotId: row.plotId,
              recipientId: row.userId,
              kind: "PRIVATE_DOCUMENT",
              mime: "application/pdf",
            },
            select: { id: true, name: true },
          })
        : [];
    const snapshot = row.snapshot as { plans?: string[] };
    return {
      record,
      documents,
      plans: snapshot.plans ?? (row.plot.details as { plans?: string[] }).plans ?? [],
    };
  }

  async issue(actorId: string, reservationId: string, body: unknown) {
    const data = parse(planInput, body);
    const firstDue = new Date(data.firstDue + "T12:00:00Z");
    if (data.firstDue < new Date(Date.now() + 3600000).toISOString().slice(0, 10))
      throw new BadRequestException("Choose today or a future first due date.");
    return this.db.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(461992014)`;
      await this.staff(tx, actorId);
      const r = await tx.plotReservation.findUnique({
        where: { id: reservationId },
        include: { plot: true, payment: true, purchase: true },
      });
      if (!r) throw new NotFoundException("Reservation not found.");
      if (r.purchase) throw new ConflictException("A purchase schedule already exists.");
      if (
        r.status !== "ACTIVE" ||
        !r.accessExpiresAt ||
        r.accessExpiresAt <= new Date() ||
        !(
          r.payment?.status === "SUCCESS" ||
          (r.amountKobo === 0n && r.termsVersion === "purchase-agreement-v1")
        ) ||
        r.plot.availability !== "Reserved"
      )
        throw new ConflictException("A confirmed, active reservation is required.");
      const snapshot = r.snapshot as {
        plans?: string[];
        price: string;
        legalFee: string;
        surveyFee: string;
        documentationFee: string;
      };
      const details = r.plot.details as { plans?: string[] };
      if (!(snapshot.plans ?? details.plans ?? []).includes(data.plan))
        throw new BadRequestException("This payment plan is not offered for the plot.");
      const count = data.plan === "Outright" ? 1 : data.plan === "3mo" ? 3 : 6;
      const price = new Prisma.Decimal(snapshot.price);
      const total = price
        .mul(data.plan === "6mo" ? "1.05" : "1")
        .toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP)
        .plus(snapshot.legalFee)
        .plus(snapshot.surveyFee)
        .plus(snapshot.documentationFee)
        .mul(100);
      if (!total.isInteger() || total.lt(count) || total.gt(Number.MAX_SAFE_INTEGER))
        throw new BadRequestException("The reservation does not have valid purchase fees.");
      const kobo = BigInt(total.toFixed(0));
      const split = kobo / BigInt(count);
      const row = await tx.plotPurchase.create({
        data: {
          reservationId,
          plan: data.plan,
          instalments: {
            create: Array.from({ length: count }, (_, index) => {
              const dueAt = new Date(firstDue);
              dueAt.setUTCDate(1);
              dueAt.setUTCMonth(dueAt.getUTCMonth() + index);
              const lastDay = new Date(
                Date.UTC(dueAt.getUTCFullYear(), dueAt.getUTCMonth() + 1, 0),
              ).getUTCDate();
              dueAt.setUTCDate(Math.min(firstDue.getUTCDate(), lastDay));
              return {
                number: index + 1,
                dueAt,
                amountKobo: split + (index === count - 1 ? kobo % BigInt(count) : 0n),
              };
            }),
          },
        },
        include: purchaseInclude,
      });
      await this.update(tx, actorId, r.userId, row.id, r.plot.code, "Purchase schedule available");
      return purchaseRecord(row);
    });
  }

  async allocate(actorId: string, reservationId: string, body: unknown) {
    const { documentId } = parse(allocationInput, body);
    return this.db.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(461992014)`;
      await this.staff(tx, actorId);
      const row = await tx.plotPurchase.findUnique({
        where: { reservationId },
        include: purchaseInclude,
      });
      if (!row) throw new NotFoundException("Purchase record not found.");
      if (row.allocatedAt && row.documentId === documentId) return purchaseRecord(row);
      if (row.allocatedAt || purchaseRecord(row).stage !== "Documentation")
        throw new ConflictException("All instalments must be confirmed before allocation.");
      const r = row.reservation;
      if (
        !(await tx.plotAsset.findFirst({
          where: {
            id: documentId,
            plotId: r.plotId,
            recipientId: r.userId,
            kind: "PRIVATE_DOCUMENT",
            mime: "application/pdf",
          },
        }))
      )
        throw new BadRequestException("Use a private PDF assigned to this buyer and plot.");
      const updated = await tx.plotPurchase.update({
        where: { id: row.id },
        data: { documentId, allocatedAt: new Date() },
        include: purchaseInclude,
      });
      await tx.propertyPlot.update({
        where: { id: r.plotId },
        data: { availability: "Sold", version: { increment: 1 } },
      });
      await this.update(
        tx,
        actorId,
        r.userId,
        row.id,
        r.plot.code,
        "Allocation document available",
      );
      return purchaseRecord(updated);
    });
  }

  private async update(
    tx: Prisma.TransactionClient,
    actorId: string,
    userId: string,
    id: string,
    code: string,
    title: string,
  ) {
    await tx.buyerNotification.create({
      data: {
        userId,
        title,
        body: `Open your record for ${code} in Land Library.`,
        href: `/dashboard/plots/${code}`,
      },
    });
    await recordActivity(tx, await activityActor(tx, actorId), {
      category: "PAYMENTS",
      action: title,
      targetId: id,
      targetLabel: code,
      detail: title,
    });
  }
}
