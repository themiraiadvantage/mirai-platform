"use client";
import { useState } from "react";
import { toast } from "sonner";
import { AdminPaymentTable, PaymentPagination } from "./AdminPaymentTable";
import { Button } from "@/components/ui/button";
import { useBuyerNotifications } from "@/components/mirai/BuyerNotifications";
import { post, propertyNaira as naira, usePropertyResource } from "@/lib/property-api";
import { reservationDate } from "@/lib/reservation-api";
import { downloadBuyerPaymentReceipt } from "@/lib/reservation-receipt";
import type { BuyerPayment } from "@/lib/purchase-api";
import { useSession } from "@/lib/session";

export function BuyerCheckoutButton({
  target,
  resume,
}: {
  target: { instalmentId: string } | { coRequestId: string } | { fencingInstalmentId: string } | { passInstalmentId: string };
  resume?: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  const [reference, setReference] = useState("");
  async function submit() {
    setBusy(true);
    try {
      await post("/manual-payments", { target, reference });
      toast.success("Payment submitted for staff confirmation");
      setOpen(false); setReference("");
      window.location.reload();
    } catch (e) { toast.error(e instanceof Error ? e.message : "Could not record payment."); }
    finally { setBusy(false); }
  }
  return open ? (
    <form className="flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); void submit(); }}>
      <input className="filter-select" aria-label="Transfer reference" placeholder="Transfer reference" required minLength={3} maxLength={120} value={reference} onChange={(e) => setReference(e.target.value)} />
      <Button disabled={busy}>Submit reference</Button>
      <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
    </form>
  ) : <Button onClick={() => setOpen(true)}>{resume ? "Record transfer" : "Record payment"}</Button>;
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
        {admin && row.manualReference && row.status === "PENDING" && (["confirm", "reject"] as const).map((decision) =>
          <Button key={decision} variant="outline" disabled={!!busy} onClick={async () => {
            setBusy(row.id);
            try { await post(`/admin/manual-payments/${row.id}`, { decision }); rows.refresh(); }
            catch (e) { toast.error(e instanceof Error ? e.message : "Could not review payment."); }
            finally { setBusy(""); }
          }}>{decision === "confirm" ? "Confirm" : "Reject"}</Button>
        )}
        {row.status === "PENDING" && !row.manualReference && (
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
      <h2 className="text-xl font-semibold">Manual and historical payments</h2>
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
          caption="Manual and historical payments"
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
                    {row.manualReference || row.reference}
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
