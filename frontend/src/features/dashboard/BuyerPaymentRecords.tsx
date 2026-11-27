"use client";
import { useState } from "react";
import { toast } from "sonner";
import { AdminPaymentTable, PaymentPagination } from "./AdminPaymentTable";
import { Button } from "@/components/ui/button";
import { useBuyerNotifications } from "@/components/mirai/BuyerNotifications";
import { post, propertyNaira as naira, usePropertyResource } from "@/lib/property-api";
import { checkoutUrl, reservationDate } from "@/lib/reservation-api";
import { downloadBuyerPaymentReceipt } from "@/lib/reservation-receipt";
import type { BuyerPayment } from "@/lib/purchase-api";
import { useSession } from "@/lib/session";

export function BuyerCheckoutButton({
  target,
  resume,
}: {
  target: { instalmentId: string } | { coRequestId: string };
  resume?: boolean;
}) {
  const [busy, setBusy] = useState(false);
  async function checkout() {
    setBusy(true);
    try {
      const { authorizationUrl } = await post<{ authorizationUrl: string }>(
        "/buyer-payments/checkout",
        target,
      );
      window.location.assign(checkoutUrl(authorizationUrl));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not open Paystack checkout.");
      setBusy(false);
    }
  }
  return (
    <Button disabled={busy} onClick={() => void checkout()}>
      {busy ? "Opening Paystack…" : resume ? "Resume checkout" : "Pay with Paystack"}
    </Button>
  );
}

const statusLabels = {
  PENDING: "Awaiting confirmation",
  FAILED: "Payment unsuccessful",
  SUCCESS: "Confirmed",
  REVIEW_REQUIRED: "Needs staff review",
};

export function BuyerPaymentRecords({ admin = false }: { admin?: boolean }) {
  const [cursors, setCursors] = useState<string[]>([]);
  const cursor = cursors.at(-1) || "";
  const [busy, setBusy] = useState("");
  const session = useSession();
  const notifications = useBuyerNotifications();
  const base = admin ? "/admin/buyer-payments" : "/buyer-payments";
  const rows = usePropertyResource<{ items: BuyerPayment[]; nextCursor: string | null }>(
    base + (cursor ? `?cursor=${encodeURIComponent(cursor)}` : ""),
  );
  async function verify(row: BuyerPayment) {
    setBusy(row.id);
    try {
      const updated = await post<BuyerPayment>(base + "/verify", { reference: row.reference });
      toast.success(statusLabels[updated.status]);
      rows.refresh();
      if (!admin) void notifications.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not verify payment.");
    } finally {
      setBusy("");
    }
  }
  function actions(row: BuyerPayment) {
    return (
      <div className="flex flex-wrap gap-2">
        {row.status === "PENDING" && (
          <Button variant="outline" disabled={!!busy} onClick={() => void verify(row)}>
            {busy === row.id ? "Checking…" : "Check payment"}
          </Button>
        )}
        {!admin && row.status === "SUCCESS" && (
          <Button
            variant="outline"
            onClick={() =>
              void downloadBuyerPaymentReceipt(row, session?.name).catch((e) =>
                toast.error(e.message),
              )
            }
          >
            Download receipt
          </Button>
        )}
      </div>
    );
  }
  if (!admin && rows.data?.items.length === 0 && !cursor) return null;
  return (
    <section className="surface mt-7 p-5 sm:p-7">
      <h2 className="text-xl font-semibold">Instalments and co-ownership payments</h2>
      {rows.loading && (
        <p role="status" className="mt-3">
          Loading payments…
        </p>
      )}
      {rows.error && (
        <div className="mt-3" role="alert">
          <p>{rows.error}</p>
          <Button className="mt-3" variant="outline" onClick={rows.refresh}>
            Try again
          </Button>
        </div>
      )}
      {rows.data?.items.length === 0 && (
        <p className="mt-3 text-muted-foreground">No payments yet.</p>
      )}
      {admin ? (
        <AdminPaymentTable
          caption="Instalments and co-ownership payments"
          headings={["Buyer", "Purchase", "Payment", "Status", "Date", "Actions"]}
          rows={(rows.data?.items || []).map((row) => ({
            id: row.id,
            cells: [
              <div key="buyer">
                <strong>{row.buyer?.name || "Buyer"}</strong>
                <small>{row.buyer?.email}</small>
              </div>,
              <div key="plot">
                <strong>{row.plot.code}</strong>
                <small>{row.plot.title}</small>
                <small>{row.purpose}</small>
              </div>,
              <div key="payment">
                <strong>{naira(row.amount)}</strong>
              </div>,
              statusLabels[row.status],
              reservationDate(row.paidAt || row.createdAt),
              actions(row),
            ],
          }))}
        />
      ) : (
        <ul className="mt-3 divide-y">
          {rows.data?.items.map((row) => (
            <li key={row.id} className="flex flex-wrap items-center justify-between gap-4 py-4">
              <div className="min-w-0">
                <p className="font-semibold">
                  {row.plot.code} · {row.purpose} · {naira(row.amount)}
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {statusLabels[row.status]} · {reservationDate(row.paidAt || row.createdAt)}
                </p>
                <p className="mt-1 break-all font-mono text-xs text-muted-foreground">
                  {row.reference}
                </p>
              </div>
              {actions(row)}
            </li>
          ))}
        </ul>
      )}
      <PaymentPagination
        label="Purchase payments pagination"
        page={cursors.length + 1}
        pageSize={20}
        count={rows.data?.items.length || 0}
        loading={rows.loading}
        hasNext={!!rows.data?.nextCursor}
        previous={() => setCursors((current) => current.slice(0, -1))}
        next={() => {
          if (rows.data?.nextCursor) setCursors((current) => [...current, rows.data!.nextCursor!]);
        }}
      />
    </section>
  );
}
