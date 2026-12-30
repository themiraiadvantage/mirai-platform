import { Injectable, ServiceUnavailableException, UnauthorizedException } from "@nestjs/common";
import { timingSafeEqual } from "node:crypto";
import { config } from "../config";

export type FlutterwaveTransaction = {
  reference: string;
  status: string;
  amount: number;
  currency: string;
  domain: "test" | "live";
  id: number | string;
  paid_at: string | null;
  customer: { email: string };
};

@Injectable()
export class FlutterwaveService {
  private get demo() {
    return config.FLUTTERWAVE_DEMO;
  }

  assertConfigured() {
    if (this.demo) return;
    if (!config.FLW_SECRET_KEY || !config.FLW_PUBLIC_KEY)
      throw new ServiceUnavailableException("Flutterwave checkout is not configured.");
  }

  private async request<T>(path: string, body?: unknown): Promise<T> {
    this.assertConfigured();
    if (this.demo) throw new ServiceUnavailableException("Demo checkout is handled locally.");
    try {
      const response = await fetch(`https://api.flutterwave.com/v3${path}`, {
        method: body ? "POST" : "GET",
        headers: { Authorization: `Bearer ${config.FLW_SECRET_KEY}`, "Content-Type": "application/json" },
        ...(body ? { body: JSON.stringify(body) } : {}),
        signal: AbortSignal.timeout(18000),
      });
      const result = (await response.json()) as { status: string; data: T };
      if (!response.ok || result.status !== "success" || !result.data) throw new Error();
      return result.data;
    } catch {
      throw new ServiceUnavailableException(
        "Flutterwave could not process this request. Please retry and check the payment status before paying again.",
      );
    }
  }

  async initialize(email: string, amount: number, reference: string, purpose = "land_purchase") {
    this.assertConfigured();
    if (this.demo)
      return `${config.FRONTEND_URL.replace(/\/$/, "")}/dashboard/payments/return?reference=${encodeURIComponent(reference)}&demo=1`;
    const data = await this.request<{ link: string }>("/payments", {
      tx_ref: reference,
      amount: amount / 100,
      currency: "NGN",
      redirect_url: `${config.FRONTEND_URL.replace(/\/$/, "")}/dashboard/payments/return`,
      customer: { email },
      meta: { purpose, reference },
      customizations: { title: "MIRAI", description: "MIRAI payment" },
    });
    const url = new URL(data.link);
    if (!["https://checkout.flutterwave.com", "https://checkout-v3.flutterwave.com", "https://checkout-v2.dev-flutterwave.com"].includes(url.origin))
      throw new ServiceUnavailableException("Flutterwave returned an unexpected checkout link.");
    return data.link;
  }

  async verify(reference: string, email = "", amountKobo?: bigint): Promise<FlutterwaveTransaction> {
    this.assertConfigured();
    if (this.demo)
      return { reference, status: "success", amount: Number(amountKobo ?? 0n) / 100, currency: "NGN", domain: "test", id: `demo-${reference}`, paid_at: new Date().toISOString(), customer: { email } };
    const data = await this.request<any>(`/transactions/verify_by_reference?tx_ref=${encodeURIComponent(reference)}`);
    const tx = data;
    const providerStatus = String(tx.status ?? "").toLowerCase();
    return {
      reference: tx.tx_ref ?? tx.reference,
      // Flutterwave has used both `successful` and `success` in different
      // response surfaces. Keep one internal value so payment services do not
      // accidentally leave a paid checkout pending.
      status: ["successful", "success", "completed"].includes(providerStatus)
        ? "success"
        : providerStatus,
      amount: Number(tx.charged_amount ?? tx.amount) * 100,
      currency: tx.currency,
      domain: config.FLW_MODE,
      id: tx.id,
      paid_at: tx.charged_at ?? tx.created_at ?? null,
      customer: { email: tx.customer?.email ?? "" },
    };
  }

  authenticateWebhook(rawOrSignature: unknown, maybeSignature?: unknown) {
    const signature = maybeSignature ?? rawOrSignature;
    if (typeof signature !== "string" || !config.FLW_SECRET_HASH || signature.length !== config.FLW_SECRET_HASH.length)
      throw new UnauthorizedException("Invalid Flutterwave webhook signature.");
    if (!timingSafeEqual(Buffer.from(signature), Buffer.from(config.FLW_SECRET_HASH)))
      throw new UnauthorizedException("Invalid Flutterwave webhook signature.");
  }
}
