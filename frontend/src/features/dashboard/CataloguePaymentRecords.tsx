"use client";
import { useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { AdminPaymentTable, PaymentPagination } from "./AdminPaymentTable";
import { Button } from "@/components/ui/button";
import { post, propertyNaira as naira, usePropertyResource } from "@/lib/property-api";
import { checkoutUrl, reservationDate } from "@/lib/reservation-api";
import { downloadCatalogueReceipt } from "@/lib/reservation-receipt";
import { useSession } from "@/lib/session";
import type { CataloguePayment, CataloguePaymentPage } from "@/lib/catalogue-access";

export function CataloguePaymentRecords({
  admin = false,
  summary = false,
  allowVerify = true,
}: {
  admin?: boolean;
  summary?: boolean;
  allowVerify?: boolean;
}) {
  const [cursors, setCursors] = useState<string[]>([]);
  const cursor = cursors.at(-1) || "";
  const [busy, setBusy] = useState("");
  const session = useSession();
  const base = admin ? "/admin/catalogue-access" : "/catalogue-access";
  const page = usePropertyResource<CataloguePaymentPage>(
    base + "/payments" + (cursor ? `?cursor=${encodeURIComponent(cursor)}` : ""),
  );
  useEffect(() => {
    if (!admin) return;
    const refresh = () => {
      if (document.visibilityState === "visible") page.refresh();
    };
    window.addEventListener("focus", refresh);
    const timer = setInterval(refresh, 30000);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", refresh);
    };
  }, [admin, page.refresh]);
  async function verify(row: CataloguePayment) {
    setBusy(row.id);
    try {
      const saved = await post<CataloguePayment>(base + "/verify", { reference: row.reference });
      toast.success(
        saved.status === "SUCCESS" ? "Annual access confirmed" : "Payment status updated",
      );
      page.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not verify payment.");
    } finally {
      setBusy("");
    }
  }
  function actions(row: CataloguePayment) {
    return (
      <div className="flex flex-wrap gap-2">
        {allowVerify && row.status !== "SUCCESS" && (
          <Button variant="outline" disabled={!!busy} onClick={() => void verify(row)}>
            {busy === row.id ? "Checking…" : "Check payment"}
          </Button>
        )}
        {!admin && row.authorizationUrl && (
          <Button onClick={() => window.location.assign(checkoutUrl(row.authorizationUrl!))}>
            Resume checkout
          </Button>
        )}
        {row.status === "SUCCESS" && (
          <Button
            variant="outline"
            onClick={() =>
              void downloadCatalogueReceipt(row, row.buyer?.name || session?.name).catch((e) =>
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
  return (
    <>
      {summary && (
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          <div className="admin-stat">
            <span>Total collected</span>
            <strong>{page.data ? naira(page.data.paid) : "…"}</strong>
            <p>Confirmed annual access payments</p>
          </div>
          <div className="admin-stat">
            <span>Active buyer access</span>
            <strong>{page.data?.active ?? "…"}</strong>
            <p>Buyers with access to all published plots</p>
          </div>
        </div>
      )}
      <section className="surface mt-7 p-5 sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-semibold">Annual catalogue access</h2>
          <Button variant="outline" disabled={page.loading} onClick={page.refresh}>
            <RefreshCw size={16} aria-hidden="true" /> Refresh
          </Button>
        </div>
        <p className="mt-2 text-sm text-muted-foreground">
          One payment covers all published plots for 12 months.
        </p>
        {page.loading && (
          <p className="mt-4" role="status">
            Loading access payments…
          </p>
        )}
        {page.error && (
          <div role="alert" className="mt-4">
            <p>{page.error}</p>
            <Button className="mt-2" variant="outline" onClick={page.refresh}>
              Try again
            </Button>
          </div>
        )}
        {!page.loading && !page.error && !page.data?.items.length && (
          <p className="mt-4 text-sm text-muted-foreground">No annual access payments yet.</p>
        )}
        {admin ? (
          <AdminPaymentTable
            caption="Annual access payments"
            headings={["Buyer", "Payment", "Status", "Dates", "Actions"]}
            rows={(page.data?.items || []).map((row) => ({
              id: row.id,
              cells: [
                <div key="buyer">
                  <strong>{row.buyer?.name || "Buyer"}</strong>
                  <small>{row.buyer?.email}</small>
                </div>,
                <div key="payment">
                  <strong>{naira(row.amount)}</strong>
                </div>,
                <span
                  key="status"
                  className={
                    "inline-flex rounded-full px-3 py-1 text-xs font-medium " +
                    (row.status === "SUCCESS"
                      ? "bg-emerald-50 text-emerald-800"
                      : row.status === "PENDING"
                        ? "bg-amber-50 text-amber-800"
                        : "bg-slate-100 text-slate-700")
                  }
                >
                  {row.status === "SUCCESS"
                    ? "Confirmed"
                    : row.status === "PENDING"
                      ? "Awaiting payment"
                      : row.status === "FAILED"
                        ? "Unsuccessful"
                        : "Checkout expired"}
                </span>,
                <div key="dates">
                  <strong>{reservationDate(row.paidAt || row.createdAt)}</strong>
                  <small>
                    {row.expiresAt
                      ? `Access ends ${reservationDate(row.expiresAt)}`
                      : "Not activated"}
                  </small>
                </div>,
                actions(row),
              ],
            }))}
          />
        ) : (
          <ul className="mt-4 divide-y">
            {page.data?.items.map((row) => (
              <li key={row.id} className="flex flex-wrap items-center justify-between gap-4 py-4">
                <div className="min-w-0">
                  <p className="font-semibold">
                    {naira(row.amount)} ·{" "}
                    {row.status === "SUCCESS"
                      ? "Confirmed"
                      : row.status === "PENDING"
                        ? "Awaiting payment"
                        : row.status === "FAILED"
                          ? "Unsuccessful"
                          : "Checkout expired"}
                  </p>
                  {admin && (
                    <p className="mt-1 text-sm">
                      {row.buyer?.name} · {row.buyer?.email}
                    </p>
                  )}
                  <p className="mt-1 text-sm text-muted-foreground">
                    {reservationDate(row.paidAt || row.createdAt)}
                  </p>
                  {row.expiresAt && (
                    <p className="mt-1 text-sm text-muted-foreground">
                      Access ends {reservationDate(row.expiresAt)}
                    </p>
                  )}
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
          label="Annual access pagination"
          page={cursors.length + 1}
          total={page.data?.total}
          pageSize={10}
          count={page.data?.items.length || 0}
          loading={page.loading}
          hasNext={!!page.data?.nextCursor}
          previous={() => setCursors((current) => current.slice(0, -1))}
          next={() => {
            if (page.data?.nextCursor)
              setCursors((current) => [...current, page.data!.nextCursor!]);
          }}
        />
      </section>
    </>
  );
}
