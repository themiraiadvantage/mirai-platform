import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { PrismaService } from "../database/prisma.service";
import { Prisma } from "../generated/prisma/client";
import { resolveStaffPermissions } from "../auth/staff-permissions";
import { activityActor, recordActivity } from "../activity/record-activity";
import { parse } from "../property/property.validation";
import { monthlySchedule } from "./pricing";

const targetInput = z.object({
  target: z.union([
    z.object({ instalmentId: z.string().uuid() }).strict(),
    z.object({ fencingInstalmentId: z.string().uuid() }).strict(),
    z.object({ passInstalmentId: z.string().uuid() }).strict(),
    z.object({ coRequestId: z.string().uuid() }).strict(),
  ]),
  reference: z.string().trim().min(3).max(120),
}).strict();

@Injectable()
export class ManualPaymentService {
  constructor(private readonly db: PrismaService) {}
  private write<T>(work: (tx: Prisma.TransactionClient) => Promise<T>) {
    return this.db.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(461992014)`;
      return work(tx);
    });
  }
  private async passPlan(tx: Prisma.TransactionClient, userId: string, includeCompleted = false) {
    const row = await tx.cataloguePayment.findFirst({
      where: { userId, status: { in: includeCompleted ? ["MANUAL", "PARTIAL", "SUCCESS"] : ["MANUAL", "PARTIAL"] }, instalments: { some: {} } },
      orderBy: { createdAt: "desc" },
      include: { instalments: { orderBy: { number: "asc" }, include: { payments: { where: { status: { in: ["PENDING", "SUCCESS"] } }, orderBy: { createdAt: "desc" } } } } },
    });
    return row ? { id: row.id, instalments: row.instalments.map((i) => ({
      id: i.id, number: i.number, amount: Number(i.amountKobo) / 100, dueAt: i.dueAt,
      status: i.payments[0]?.status ?? "OUTSTANDING",
    })) } : null;
  }
  async getPass(userId: string) { return this.passPlan(this.db, userId, true); }
  async startPass(userId: string) {
    return this.write(async (tx) => {
      const user = await tx.user.findUniqueOrThrow({ where: { id: userId } });
      if (user.staffRole || !user.emailVerifiedAt) throw new ForbiddenException();
      const pending = await this.passPlan(tx, userId);
      if (pending) return pending;
      const active = await tx.cataloguePayment.findFirst({ where: {
        userId, status: "SUCCESS", expiresAt: { gt: new Date() },
      } });
      if (active) throw new ConflictException("Your Mirai Pass is already active.");
      await tx.cataloguePayment.create({ data: {
        userId, amountKobo: 3000000n, status: "MANUAL",
        reference: `MIRAI-ACCESS-${randomUUID().replaceAll("-", "")}`,
        checkoutExpiresAt: new Date(Date.now() + 365 * 86400000),
        instalments: { create: monthlySchedule(3000000n, 12, new Date()) },
      } });
      return this.passPlan(tx, userId);
    });
  }
  async submit(userId: string, body: unknown) {
    const { target, reference } = parse(targetInput, body);
    return this.write(async (tx) => {
      const user = await tx.user.findUniqueOrThrow({ where: { id: userId } });
      if (user.staffRole || !user.emailVerifiedAt) throw new ForbiddenException();
      const contribution = "coRequestId" in target ? await tx.coRequest.findFirst({
        where: { id: target.coRequestId, userId, status: "ACTIVE", match: { status: "ACTIVE" } },
        include: { contributions: true },
      }) : null;
      if ("coRequestId" in target && !contribution) throw new NotFoundException("Active partnership not found.");
      const installment = "coRequestId" in target ? null : "instalmentId" in target
        ? await tx.purchaseInstalment.findFirst({ where: { id: target.instalmentId, purchase: { userId } } })
        : "fencingInstalmentId" in target
          ? await tx.fencingInstalment.findFirst({ where: { id: target.fencingInstalmentId, request: { userId, status: { not: "CANCELLED" } } } })
          : await tx.passInstalment.findFirst({ where: { id: target.passInstalmentId, cataloguePayment: { userId, status: { in: ["MANUAL", "PARTIAL"] } } } });
      const amount = contribution
        ? contribution.contributions.reduce((total, p) => total.minus(p.amount), new Prisma.Decimal((contribution.offer as { total: number }).total)).mul(100)
        : new Prisma.Decimal(installment?.amountKobo.toString() ?? "0");
      if (!amount.isInteger() || amount.lte(0) || amount.gt(Number.MAX_SAFE_INTEGER))
        throw new BadRequestException("No valid outstanding amount.");
      const existing = await tx.buyerPayment.findFirst({
        where: { ...target, status: { in: ["PENDING", "SUCCESS", "REVIEW_REQUIRED"] } },
      });
      if (existing) throw new ConflictException("This installment already has a payment or a submission under review.");
      if (await tx.buyerPayment.findUnique({ where: { manualReference: reference } }))
        throw new ConflictException("This transfer reference has already been recorded.");
      const payment = await tx.buyerPayment.create({
        data: { ...target, userId, manualReference: reference, reference: `MIRAI-MAN-${randomUUID()}`, amountKobo: BigInt(amount.toFixed(0)) },
      });
      return { id: payment.id, status: payment.status };
    });
  }
  async confirm(actorId: string, id: string, body: unknown) {
    const { decision } = parse(z.object({ decision: z.enum(["confirm", "reject"]) }).strict(), body);
    return this.write(async (tx) => {
      const actor = await tx.user.findUniqueOrThrow({ where: { id: actorId } });
      if (!resolveStaffPermissions(actor).includes("payments")) throw new ForbiddenException();
      const row = await tx.buyerPayment.findUnique({ where: { id } });
      if (!row || !row.manualReference) throw new NotFoundException("Manual payment not found.");
      if (row.status !== "PENDING") throw new ConflictException("Payment has already been reviewed.");
      const saved = await tx.buyerPayment.update({
        where: { id }, data: { status: decision === "confirm" ? "SUCCESS" : "FAILED", confirmedBy: actorId, paidAt: decision === "confirm" ? new Date() : null },
      });
      if (decision === "confirm" && row.coRequestId) {
        const request = await tx.coRequest.findUniqueOrThrow({ where: { id: row.coRequestId }, include: { contributions: true, match: true } });
        const remaining = request.contributions.reduce((total, p) => total.minus(p.amount), new Prisma.Decimal((request.offer as { total: number }).total));
        const amount = new Prisma.Decimal(row.amountKobo.toString()).div(100);
        if (request.status !== "ACTIVE" || request.match?.status !== "ACTIVE" || remaining.lt(amount))
          throw new ConflictException("The partnership balance has changed. Review the payment.");
        await tx.coContribution.create({ data: { requestId: request.id, reference: row.reference, amount, receivedAt: new Date() } });
      }
      if (decision === "confirm" && row.passInstalmentId) {
        const installment = await tx.passInstalment.findUniqueOrThrow({ where: { id: row.passInstalmentId } });
        const pass = await tx.cataloguePayment.findUniqueOrThrow({ where: { id: installment.cataloguePaymentId } });
        const outstanding = await tx.passInstalment.count({ where: {
          cataloguePaymentId: pass.id, payments: { none: { status: "SUCCESS" } },
        } });
        const startsAt = pass.startsAt ?? new Date();
        const expiresAt = new Date(startsAt);
        expiresAt.setUTCFullYear(expiresAt.getUTCFullYear() + 1);
        await tx.cataloguePayment.update({ where: { id: pass.id }, data: {
          status: outstanding ? "PARTIAL" : "SUCCESS", startsAt, expiresAt: pass.expiresAt ?? expiresAt, paidAt: pass.paidAt ?? new Date(),
        } });
      }
      await tx.buyerNotification.create({ data: {
        userId: row.userId, title: decision === "confirm" ? "Payment confirmed" : "Payment needs review",
        body: `Transfer reference ${row.manualReference}: ${decision === "confirm" ? "confirmed" : "not confirmed. Contact MIRAI"}.`,
        href: row.fencingInstalmentId ? "/dashboard/fencing-tagging" : row.passInstalmentId ? "/dashboard/explore" : "/dashboard/payments",
      } });
      await recordActivity(tx, await activityActor(tx, actorId), {
        category: "PAYMENTS", action: decision === "confirm" ? "Manual payment confirmed" : "Manual payment rejected",
        targetId: id, targetLabel: row.manualReference, detail: row.reference,
      });
      return { id: saved.id, status: saved.status };
    });
  }
}
