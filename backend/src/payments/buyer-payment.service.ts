import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { activityActor, recordActivity } from "../activity/record-activity";
import { resolveStaffPermissions } from "../auth/staff-permissions";
import { PrismaService } from "../database/prisma.service";
import { Prisma } from "../generated/prisma/client";
import { parse } from "../property/property.validation";
import { PaystackService } from "./paystack.service";
import { paymentRecord } from "./purchase.service";

export const buyerReferencePattern = /^MIRAI-BUY-[a-f0-9]{32}$/;
const checkoutInput = z.union([
  z.object({ instalmentId: z.string().uuid() }).strict(),
  z.object({ coRequestId: z.string().uuid() }).strict(),
]);
const include = {
  user: { select: { id: true, name: true, email: true } },
  instalment: { include: { purchase: { include: { reservation: { include: { plot: true } } } } } },
  coRequest: { include: { match: true, plot: true, contributions: true } },
} satisfies Prisma.BuyerPaymentInclude;

function remaining(request: {
  offer: Prisma.JsonValue;
  contributions: { amount: Prisma.Decimal }[];
}) {
  return request.contributions.reduce(
    (total, payment) => total.minus(payment.amount),
    new Prisma.Decimal((request.offer as { total: number }).total),
  );
}

function present(row: Prisma.BuyerPaymentGetPayload<{ include: typeof include }>) {
  const plot = row.instalment?.purchase.reservation.plot ?? row.coRequest!.plot;
  return {
    id: row.id,
    ...paymentRecord(row),
    purpose: row.instalmentId ? "Instalment" : "Co-ownership contribution",
    plot: { code: plot.code, title: plot.title },
    createdAt: row.createdAt,
  };
}

@Injectable()
export class BuyerPaymentService {
  constructor(
    private readonly db: PrismaService,
    private readonly paystack: PaystackService,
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

  async list(userId: string, cursor?: string, admin = false) {
    if (admin) {
      const actor = await this.db.user.findUniqueOrThrow({ where: { id: userId } });
      if (!resolveStaffPermissions(actor).includes("payments")) throw new ForbiddenException();
    }
    const where = admin ? {} : { userId };
    if (cursor && !(await this.db.buyerPayment.findFirst({ where: { ...where, id: cursor } })))
      throw new NotFoundException("Payment not found.");
    const rows = await this.db.buyerPayment.findMany({
      where,
      include,
      take: 21,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    });
    return {
      items: rows.slice(0, 20).map((row) => ({
        ...present(row),
        ...(admin ? { buyer: row.user } : {}),
      })),
      nextCursor: rows.length > 20 ? rows[19].id : null,
    };
  }

  async checkout(userId: string, body: unknown) {
    const target = parse(checkoutInput, body);
    this.paystack.assertConfigured();
    const intent = await this.write(async (tx) => {
      const user = await tx.user.findUniqueOrThrow({ where: { id: userId } });
      if (user.staffRole || !user.emailVerifiedAt) throw new ForbiddenException();
      let amount: Prisma.Decimal;
      if ("instalmentId" in target) {
        const row = await tx.purchaseInstalment.findFirst({
          where: { id: target.instalmentId, purchase: { reservation: { userId } } },
          include: { purchase: true },
        });
        if (!row) throw new NotFoundException("Instalment not found.");
        if (
          row.purchase.allocatedAt ||
          (await tx.buyerPayment.count({ where: { ...target, status: "SUCCESS" } }))
        )
          throw new ConflictException("This instalment has already been paid.");
        amount = new Prisma.Decimal(row.amountKobo.toString());
      } else {
        const request = await tx.coRequest.findFirst({
          where: { id: target.coRequestId, userId },
          include: { match: true, contributions: true },
        });
        if (!request) throw new NotFoundException("Partnership not found.");
        if (request.status !== "ACTIVE" || request.match?.status !== "ACTIVE")
          throw new ConflictException("Both buyers must accept before checkout.");
        amount = remaining(request).mul(100);
      }
      if (!amount.isInteger() || amount.lte(0) || amount.gt(Number.MAX_SAFE_INTEGER))
        throw new BadRequestException("There is no valid outstanding payment.");
      const pending = await tx.buyerPayment.findFirst({
        where: { ...target, userId, status: { in: ["PENDING", "REVIEW_REQUIRED"] } },
        orderBy: { createdAt: "desc" },
      });
      if (pending) {
        if (
          pending.status === "REVIEW_REQUIRED" ||
          pending.amountKobo !== BigInt(amount.toFixed(0))
        )
          throw new ConflictException(
            "Contact MIRAI about your previous payment before starting another checkout.",
          );
        return { row: pending, email: user.email };
      }
      const row = await tx.buyerPayment.create({
        data: {
          ...target,
          userId,
          amountKobo: BigInt(amount.toFixed(0)),
          reference: `MIRAI-BUY-${randomUUID().replaceAll("-", "")}`,
        },
      });
      return { row, email: user.email };
    });
    return this.db.$transaction(
      async (tx) => {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${intent.row.reference}, 0))`;
        const row = await tx.buyerPayment.findUniqueOrThrow({ where: { id: intent.row.id } });
        if (row.status !== "PENDING")
          throw new ConflictException("This checkout is closed. Refresh your record.");
        if (row.authorizationUrl) return { authorizationUrl: row.authorizationUrl };
        const authorizationUrl = await this.paystack.initialize(
          intent.email,
          Number(row.amountKobo),
          row.reference,
          "buyer_payment",
        );
        await tx.buyerPayment.update({ where: { id: row.id }, data: { authorizationUrl } });
        return { authorizationUrl };
      },
      { timeout: 26000 },
    );
  }

  async verify(userId: string | null, input: unknown, admin = false) {
    const reference = parse(z.string().regex(buyerReferencePattern), input);
    if (admin) {
      const actor = await this.db.user.findUniqueOrThrow({ where: { id: userId! } });
      if (!resolveStaffPermissions(actor).includes("payments")) throw new ForbiddenException();
    }
    const row = await this.db.buyerPayment.findUnique({ where: { reference }, include });
    if (!row || (userId && !admin && row.userId !== userId)) {
      if (!userId) return null;
      throw new NotFoundException("Payment not found.");
    }
    if (row.status === "SUCCESS" || row.status === "REVIEW_REQUIRED") return present(row);
    const result = await this.paystack.verify(reference);
    if (
      result.reference !== reference ||
      !Number.isSafeInteger(result.amount) ||
      BigInt(result.amount) !== row.amountKobo ||
      result.currency !== "NGN" ||
      result.domain !== "test" ||
      result.customer?.email?.toLowerCase() !== row.user.email.toLowerCase()
    )
      throw new BadRequestException("Payment details do not match the checkout.");
    return this.write(async (tx) => {
      const current = await tx.buyerPayment.findUniqueOrThrow({ where: { reference }, include });
      if (current.status === "SUCCESS" || current.status === "REVIEW_REQUIRED")
        return present(current);
      if (result.status !== "success") {
        if (!["failed", "abandoned", "reversed"].includes(result.status)) return present(current);
        return present(
          await tx.buyerPayment.update({
            where: { reference },
            data: { status: "FAILED" },
            include,
          }),
        );
      }
      if (result.id == null || !result.paid_at || !Number.isFinite(Date.parse(result.paid_at)))
        throw new BadRequestException("Paystack has not returned a confirmed payment date.");
      const receivedAt = new Date(result.paid_at);
      const request = current.coRequest;
      const amount = new Prisma.Decimal(current.amountKobo.toString()).div(100);
      const existingInstalmentPayment = current.instalmentId
        ? await tx.buyerPayment.count({
            where: { instalmentId: current.instalmentId, status: "SUCCESS" },
          })
        : 0;
      const eligible = request
        ? request.status === "ACTIVE" &&
          request.match?.status === "ACTIVE" &&
          remaining(request).gte(amount) &&
          !(await tx.coContribution.findUnique({ where: { reference } }))
        : !current.instalment?.purchase.allocatedAt && !existingInstalmentPayment;
      if (eligible && request) {
        await tx.coContribution.create({
          data: { requestId: request.id, reference, amount, receivedAt },
        });
      }
      const saved = await tx.buyerPayment.update({
        where: { reference },
        data: {
          status: eligible ? "SUCCESS" : "REVIEW_REQUIRED",
          providerId: String(result.id),
          paidAt: receivedAt,
        },
        include,
      });
      const payment = present(saved);
      const title = eligible ? `${payment.purpose} confirmed` : "Payment received; review required";
      await tx.buyerNotification.create({
        data: {
          userId: row.userId,
          title,
          href: "/dashboard/payments",
          body: eligible
            ? `${payment.plot.code}: your payment is recorded.`
            : `Contact MIRAI with reference ${reference}.`,
        },
      });
      await recordActivity(tx, await activityActor(tx, row.userId), {
        category: "PAYMENTS",
        action: title,
        targetId: row.id,
        targetLabel: payment.plot.code,
        detail: reference,
      });
      return payment;
    });
  }
}
