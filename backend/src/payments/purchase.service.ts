import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { z } from "zod";
import { activityActor, recordActivity } from "../activity/record-activity";
import { resolveStaffPermissions } from "../auth/staff-permissions";
import { PrismaService } from "../database/prisma.service";
import { Prisma } from "../generated/prisma/client";
import { parse } from "../property/property.validation";
import { CatalogueAccessService } from "./catalogue-access.service";
import { monthlySchedule, transactionTotalKobo } from "./pricing";

export const purchaseInclude = {
  plot: { select: { code: true, title: true, location: true, state: true } },
  document: { select: { id: true, name: true } },
  instalments: { orderBy: { number: "asc" }, include: { payments: {
    where: { status: { in: ["SUCCESS", "PENDING", "REVIEW_REQUIRED"] } }, orderBy: { createdAt: "desc" },
  } } },
} satisfies Prisma.PlotPurchaseInclude;
const planInput = z.object({ plan: z.enum(["Outright", "3mo", "6mo", "12mo"]), firstDue: z.string().date() }).strict();
export function paymentRecord(p: { reference: string; status: string; amountKobo: bigint; paidAt: Date | null; authorizationUrl: string | null }) {
  return { reference: p.reference, amount: Number(p.amountKobo) / 100, status: p.status, paidAt: p.paidAt,
    authorizationUrl: p.status === "PENDING" ? p.authorizationUrl : null };
}
function present(row: Prisma.PlotPurchaseGetPayload<{ include: typeof purchaseInclude }>) {
  const instalments = row.instalments.map((i) => ({
    id: i.id, number: i.number, amount: Number(i.amountKobo) / 100, dueAt: i.dueAt,
    payment: i.payments.length ? paymentRecord(i.payments.find((p) => p.status === "SUCCESS") ?? i.payments[0]) : null,
  }));
  const snapshot = row.snapshot as { price: string; legalFee: string; surveyFee: string; documentationFee: string };
  const total = row.plan === "Pending"
    ? Number(transactionTotalKobo(BigInt(new Prisma.Decimal(snapshot.price).plus(snapshot.legalFee).plus(snapshot.surveyFee).plus(snapshot.documentationFee).mul(100).toFixed(0)))) / 100
    : Number(row.instalments.reduce((sum, i) => sum + i.amountKobo, 0n)) / 100;
  const paid = Number(row.instalments.reduce((sum, i) => sum + (i.payments.some((p) => p.status === "SUCCESS") ? i.amountKobo : 0n), 0n)) / 100;
  const stage = row.allocatedAt ? "Complete" : instalments.length && instalments.every((i) => i.payment?.status === "SUCCESS") ? "Documentation" : "Payment";
  return { id: row.id, plan: row.plan, plot: row.plot, allocatedAt: row.allocatedAt, document: row.document, stage, total, paid, instalments };
}

@Injectable()
export class PurchaseService {
  constructor(private readonly db: PrismaService, private readonly access: CatalogueAccessService) {}
  private async staff(tx: Prisma.TransactionClient, id: string) {
    const user = await tx.user.findUniqueOrThrow({ where: { id } });
    if (!resolveStaffPermissions(user).includes("purchases")) throw new ForbiddenException();
  }
  private async write<T>(work: (tx: Prisma.TransactionClient) => Promise<T>) {
    return this.db.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(461992014)`;
      return work(tx);
    });
  }
  async start(actorId: string, body: unknown) {
    const input = parse(z.object({ email: z.string().trim().email().transform((v) => v.toLowerCase()), plotCode: z.string().trim().min(3).max(30) }).strict(), body);
    return this.write(async (tx) => {
      await this.staff(tx, actorId);
      const buyer = await tx.user.findFirst({ where: { email: input.email, staffRole: null, emailVerifiedAt: { not: null } } });
      if (!buyer) throw new NotFoundException("Verified buyer not found.");
      if (!(await this.access.active(buyer.id, tx))) throw new BadRequestException("The buyer needs an active Mirai Pass.");
      const plot = await tx.propertyPlot.findUnique({ where: { code: input.plotCode } });
      if (!plot || plot.publication !== "Published" || plot.availability !== "Available")
        throw new ConflictException("Choose an available published plot.");
      const existing = await tx.plotPurchase.count({ where: { plotId: plot.id } });
      const partnership = await tx.coMatch.count({ where: { plotId: plot.id, status: { in: ["PROPOSED", "ACTIVE", "ALLOCATED"] } } });
      if (existing || partnership) throw new ConflictException("This plot already has a purchase or partnership.");
      const row = await tx.plotPurchase.create({ data: {
        userId: buyer.id, plotId: plot.id, plan: "Pending",
        snapshot: { price: plot.price.toString(), legalFee: plot.legalFee.toString(), surveyFee: plot.surveyFee.toString(),
          documentationFee: plot.documentationFee.toString(), plans: [...new Set([...(plot.details as { plans?: string[] }).plans ?? [], "12mo"])] },
      } });
      await tx.propertyPlot.update({ where: { id: plot.id }, data: { availability: "In progress", version: { increment: 1 } } });
      await this.update(tx, actorId, buyer.id, row.id, plot.code, "Purchase started");
      return { id: row.id, code: plot.code };
    });
  }
  async adminList(actorId: string, cursor?: string) {
    await this.staff(this.db, actorId);
    const rows = await this.db.plotPurchase.findMany({ take: 31, orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      include: { plot: { select: { code: true, title: true } }, user: { select: { name: true, email: true } } } });
    return { items: rows.slice(0, 30).map((r) => ({ id: r.id, plot: r.plot, buyer: r.user, purchaseId: r.id, createdAt: r.createdAt })),
      nextCursor: rows.length > 30 ? rows[29].id : null };
  }
  async list(userId: string, cursor?: string) {
    const where = { userId };
    if (cursor && !(await this.db.plotPurchase.findFirst({ where: { ...where, id: cursor } }))) throw new NotFoundException();
    const [rows, total, completed, next, paid] = await Promise.all([
      this.db.plotPurchase.findMany({ where, include: purchaseInclude, take: 31, orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}) }),
      this.db.plotPurchase.count({ where }), this.db.plotPurchase.count({ where: { ...where, allocatedAt: { not: null } } }),
      this.db.purchaseInstalment.findFirst({ where: { purchase: { userId }, payments: { none: { status: "SUCCESS" } } },
        orderBy: [{ dueAt: "asc" }, { id: "asc" }], include: { purchase: { include: { plot: true } } } }),
      this.db.buyerPayment.aggregate({ where: { userId, instalmentId: { not: null }, status: "SUCCESS" }, _sum: { amountKobo: true } }),
    ]);
    return { items: rows.slice(0, 30).map(present), total, completed, nextCursor: rows.length > 30 ? rows[29].id : null,
      paid: Number(paid._sum.amountKobo || 0n) / 100,
      next: next ? { dueAt: next.dueAt, amount: Number(next.amountKobo) / 100, code: next.purchase.plot.code } : null };
  }
  async detail(userId: string, code: string) {
    const row = await this.db.plotPurchase.findFirst({ where: { userId, plot: { code } }, include: purchaseInclude });
    if (!row) throw new NotFoundException("Purchase record not found.");
    return present(row);
  }
  async staffDetail(actorId: string, id: string) {
    await this.staff(this.db, actorId);
    const row = await this.db.plotPurchase.findUnique({ where: { id }, include: { ...purchaseInclude, plot: true } });
    if (!row) throw new NotFoundException("Purchase not found.");
    const documents = row.allocatedAt ? [] : await this.db.plotAsset.findMany({
      where: { plotId: row.plotId, recipientId: row.userId, kind: "PRIVATE_DOCUMENT", mime: "application/pdf" },
      select: { id: true, name: true },
    });
    const snapshot = row.snapshot as { plans?: string[] };
    return { record: row.plan === "Pending" ? null : present(row), documents,
      plans: [...new Set([...(snapshot.plans ?? (row.plot.details as { plans?: string[] }).plans ?? []), "12mo"])] };
  }
  async issue(actorId: string, id: string, body: unknown) {
    const data = parse(planInput, body);
    const firstDue = new Date(data.firstDue + "T12:00:00Z");
    if (data.firstDue < new Date(Date.now() + 3600000).toISOString().slice(0, 10))
      throw new BadRequestException("Choose today or a future first due date.");
    return this.write(async (tx) => {
      await this.staff(tx, actorId);
      const r = await tx.plotPurchase.findUnique({ where: { id }, include: { plot: true } });
      if (!r) throw new NotFoundException("Purchase not found.");
      if (r.plan !== "Pending") throw new ConflictException("A purchase schedule already exists.");
      const snapshot = r.snapshot as { plans?: string[]; price: string; legalFee: string; surveyFee: string; documentationFee: string };
      if (data.plan !== "12mo" && !(snapshot.plans ?? (r.plot.details as { plans?: string[] }).plans ?? []).includes(data.plan))
        throw new BadRequestException("This payment plan is not offered for the plot.");
      const count = data.plan === "Outright" ? 1 : data.plan === "3mo" ? 3 : data.plan === "6mo" ? 6 : 12;
      const base = new Prisma.Decimal(snapshot.price).plus(snapshot.legalFee).plus(snapshot.surveyFee).plus(snapshot.documentationFee).mul(100);
      if (!base.isInteger() || base.lt(count) || base.gt(Number.MAX_SAFE_INTEGER)) throw new BadRequestException("Invalid transaction total.");
      const total = transactionTotalKobo(BigInt(base.toFixed(0)));
      const row = await tx.plotPurchase.update({ where: { id }, data: { plan: data.plan, instalments: { create: monthlySchedule(total, count, firstDue) } }, include: purchaseInclude });
      await this.update(tx, actorId, r.userId, id, r.plot.code, "Purchase schedule available");
      return present(row);
    });
  }
  async allocate(actorId: string, id: string, body: unknown) {
    const { documentId } = parse(z.object({ documentId: z.string().uuid() }).strict(), body);
    return this.write(async (tx) => {
      await this.staff(tx, actorId);
      const row = await tx.plotPurchase.findUnique({ where: { id }, include: purchaseInclude });
      if (!row) throw new NotFoundException("Purchase not found.");
      if (row.allocatedAt && row.documentId === documentId) return present(row);
      if (row.allocatedAt || present(row).stage !== "Documentation") throw new ConflictException("Confirm all installments first.");
      if (!(await tx.plotAsset.findFirst({ where: { id: documentId, plotId: row.plotId, recipientId: row.userId, kind: "PRIVATE_DOCUMENT", mime: "application/pdf" } })))
        throw new BadRequestException("Use a private PDF assigned to this buyer and plot.");
      const updated = await tx.plotPurchase.update({ where: { id }, data: { documentId, allocatedAt: new Date() }, include: purchaseInclude });
      await tx.propertyPlot.update({ where: { id: row.plotId }, data: { availability: "Sold", version: { increment: 1 } } });
      await this.update(tx, actorId, row.userId, id, row.plot.code, "Allocation document available");
      return present(updated);
    });
  }
  private async update(tx: Prisma.TransactionClient, actorId: string, userId: string, id: string, code: string, title: string) {
    await tx.buyerNotification.create({ data: { userId, title, body: `Open your record for ${code} in Land Voucher.`, href: `/dashboard/plots/${code}` } });
    await recordActivity(tx, await activityActor(tx, actorId), { category: "PAYMENTS", action: title, targetId: id, targetLabel: code, detail: title });
  }
}
