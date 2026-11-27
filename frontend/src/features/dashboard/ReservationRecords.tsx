"use client";
import Link from "next/link";
import { useState } from "react";
import { CreditCard, RefreshCw, Download, ArrowUpRight, Clock3 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { post, propertyNaira as naira, usePropertyResource } from "@/lib/property-api";
import {
  checkoutUrl,
  reservationDate,
  reservationDateParts,
  type Reservation,
  type ReservationPage,
} from "@/lib/reservation-api";
import { useSession } from "@/lib/session";
import { downloadReservationReceipt } from "@/lib/reservation-receipt";
import { useBuyerNotifications } from "@/components/mirai/BuyerNotifications";
import { matchesLibraryFilters, type LibraryFilters } from "@/lib/library-filters";

const statusLabels: Record<Reservation["status"], string> = {
  ACTIVE: "Reserved",
  PENDING: "Awaiting payment",
  FAILED: "Payment unsuccessful",
  EXPIRED: "Expired",
  REVIEW_REQUIRED: "Under review",
};

export function ReservationSummary({ page }: { page: ReservationPage }) {
  return (
    <section className="mt-7" aria-labelledby="overview-reservations">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <h2 id="overview-reservations" className="text-xl font-semibold">
          Your reservations
        </h2>
        <Link
          href="/dashboard/library"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary-bright hover:underline"
        >
          View all reservations <ArrowUpRight size={14} aria-hidden="true" />
        </Link>
      </div>
      <ul className="surface divide-y divide-border overflow-hidden">
        {page.items.slice(0, 3).map((row) => (
          <li
            key={row.id}
            className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 px-4 py-4 sm:px-5"
          >
            <div className="min-w-0 flex-1 basis-56">
              <Link
                href={`/dashboard/explore/${encodeURIComponent(row.plot.code)}`}
                className="font-semibold hover:underline"
              >
                {row.plot.title}
              </Link>
              <p className="mt-1 text-sm text-muted-foreground">
                {row.plot.code} · {row.plot.location}, {row.plot.state}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <span className="text-sm font-semibold tabular-nums">
                <span className="sr-only">Reservation fee </span>
                {naira(row.amount)}
              </span>
              <span
                className={`rounded-full px-2.5 py-1 text-xs font-semibold ${row.status === "ACTIVE" ? "bg-emerald-50 text-emerald-800" : row.status === "PENDING" || row.status === "REVIEW_REQUIRED" ? "bg-amber-50 text-amber-900" : "bg-slate-100 text-slate-800"}`}
              >
                {statusLabels[row.status]}
              </span>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function ReservationRecords({
  payments = false,
  libraryFilters,
}: {
  payments?: boolean;
  libraryFilters?: LibraryFilters;
}) {
  const [cursors, setCursors] = useState<string[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const cursor = cursors.at(-1);
  const params = new URLSearchParams({
    ...(payments ? { limit: "10" } : {}),
    ...(cursor ? { cursor } : {}),
  });
  const records = usePropertyResource<ReservationPage>(
    `/reservations${params.size ? `?${params}` : ""}`,
  );
  const [busy, setBusy] = useState("");
  const [downloading, setDownloading] = useState("");
  const [error, setError] = useState("");
  const session = useSession();
  const inbox = useBuyerNotifications();
  const visible =
    records.data?.items.filter((row) =>
      (payments || !row.purchaseId) && matchesLibraryFilters(row.plot, "Reservation", libraryFilters),
    ) || [];
  const selected = visible.find((row) => row.id === selectedId);
  async function check(row: Reservation) {
    if (!row.payment || busy) return;
    setBusy(row.id);
    setError("");
    try {
      await post<Reservation>("/reservations/verify", { reference: row.payment.reference });
      records.refresh();
      await inbox.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not verify payment.");
    } finally {
      setBusy("");
    }
  }
  async function download(row: Reservation) {
    if (downloading) return;
    setDownloading(row.id);
    setError("");
    try {
      await downloadReservationReceipt(row, session?.name);
    } catch {
      setError("Could not download the receipt. Please try again.");
    } finally {
      setDownloading("");
    }
  }
  function renderRecord(row: Reservation) {
    return (
      <article key={row.id} className={payments ? "min-w-0" : "surface overflow-hidden p-5 sm:p-7"}>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="font-mono text-xs font-medium tracking-wide text-amber-800">
              {row.plot.code}
            </p>
            <h3 className="mt-2 text-xl font-semibold">{row.plot.title}</h3>
            <p className="mt-2 text-sm text-slate-700">
              {row.plot.location}, {row.plot.state} · {row.plot.size} sqm
            </p>
          </div>
          <span
            className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-sm font-semibold ${row.status === "ACTIVE" ? "bg-emerald-50 text-emerald-800" : "bg-slate-100 text-slate-800"}`}
          >
            <span
              className={`size-1.5 rounded-full ${row.status === "ACTIVE" ? "bg-emerald-600" : "bg-slate-500"}`}
              aria-hidden="true"
            />
            {statusLabels[row.status]}
          </span>
        </div>
        <dl
          className={`mt-5 grid gap-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4 min-[400px]:grid-cols-2 ${payments ? "" : "xl:grid-cols-4"}`}
        >
          <div>
            <dt className="text-xs font-medium text-slate-600">Reservation fee</dt>
            <dd className="mt-2 text-xl font-semibold tracking-tight text-slate-950">
              {naira(row.amount)}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-medium text-slate-600">Payment status</dt>
            <dd
              className={`mt-2 text-sm font-semibold ${row.payment?.status === "SUCCESS" ? "text-emerald-800" : "text-slate-900"}`}
            >
              {row.payment?.status === "SUCCESS"
                ? "Confirmed"
                : row.payment?.status === "FAILED"
                  ? "Unsuccessful"
                  : "Awaiting payment"}
            </dd>
          </div>
          {row.payment?.paidAt && (
            <ReservationDate label="Payment received" value={row.payment.paidAt} />
          )}
          {row.accessExpiresAt && (
            <ReservationDate
              label={row.status === "EXPIRED" ? "Access ended" : "Access valid until"}
              value={row.accessExpiresAt}
            />
          )}
        </dl>
        {row.status === "PENDING" && (
          <p className="mt-4 flex items-start gap-2 text-sm text-slate-700">
            <Clock3 size={17} className="shrink-0" />
            Checkout expires {reservationDate(row.checkoutExpiresAt)}. If you already paid, check
            the payment status before paying again.
          </p>
        )}
        {row.reviewReason && (
          <p className="mt-4 rounded-lg bg-amber-50 p-4 text-sm text-amber-900">
            {row.reviewReason}
          </p>
        )}
        {payments && error && (
          <p role="alert" className="mt-4 text-sm text-red-800">
            {error}
          </p>
        )}
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <Button asChild size="sm">
            <Link href={`/dashboard/explore/${row.plot.code}`}>
              View plot
              <ArrowUpRight size={14} />
            </Link>
          </Button>
          {row.payment?.status !== "SUCCESS" && row.payment && (
            <Button variant="outline" size="sm" disabled={!!busy} onClick={() => void check(row)}>
              <RefreshCw size={14} className={busy === row.id ? "animate-spin" : ""} />
              Check payment status
            </Button>
          )}
          {row.status === "PENDING" &&
            row.payment?.status !== "SUCCESS" &&
            row.payment?.authorizationUrl && (
              <Button asChild size="sm">
                <a href={checkoutUrl(row.payment.authorizationUrl)}>
                  <CreditCard size={15} />
                  Continue checkout
                </a>
              </Button>
            )}
          {row.payment?.status === "SUCCESS" && (
            <Button
              variant="ghost"
              size="sm"
              disabled={!!downloading}
              onClick={() => void download(row)}
            >
              <Download size={14} />
              {downloading === row.id ? "Preparing receipt…" : "Download receipt"}
            </Button>
          )}
        </div>
      </article>
    );
  }
  if (libraryFilters && !records.loading && !records.error && !records.data?.items.length)
    return null;
  return (
    <section className="mt-7" aria-label="Reservation records">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl">{payments ? "Reservation payments" : "Your reservations"}</h2>
          <p className="mt-2 text-sm text-slate-700">
            {payments
              ? "Your reservation fees, payment status and receipts."
              : "Your reserved plots, access periods and next steps."}
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={records.refresh}>
          <RefreshCw size={15} />
          Refresh
        </Button>
      </div>
      {payments && records.data && (
        <div className="mb-5 grid gap-4 sm:grid-cols-2">
          <div className="surface p-5">
            <p className="text-sm text-slate-700">Reservation fees paid</p>
            <p className="mt-2 text-2xl font-semibold">{naira(records.data.stats.confirmed)}</p>
          </div>
          <div className="surface p-5">
            <p className="text-sm text-slate-700">Active reservations</p>
            <p className="mt-2 text-2xl font-semibold">{records.data.stats.active}</p>
          </div>
        </div>
      )}
      {(records.error || (!payments && error)) && (
        <p
          role="alert"
          className="mb-4 rounded-xl border border-red-200 bg-red-50 p-4 text-red-800"
        >
          {records.error || error}
        </p>
      )}
      {records.loading && !records.data && (
        <div role="status" className="surface animate-pulse p-8">
          Loading your reservations…
        </div>
      )}
      {payments && visible.length > 0 && (
        <div className="surface overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[36rem] text-left text-sm">
              <thead className="border-b border-border bg-slate-50 text-slate-700">
                <tr>
                  <th scope="col" className="px-4 py-3 font-semibold sm:px-5">
                    Plot
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Amount
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Payment status
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Date
                  </th>
                  <th scope="col" className="px-4 py-3">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {visible.map((row) => {
                  const date = row.payment?.paidAt || row.createdAt;
                  const parts = reservationDateParts(date);
                  const confirmed = row.payment?.status === "SUCCESS";
                  const failed = row.payment?.status === "FAILED";
                  const review = row.status === "REVIEW_REQUIRED";
                  return (
                    <tr key={row.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3.5 sm:px-5">
                        <p className="font-semibold">{row.plot.title}</p>
                        <p className="mt-1 text-xs text-muted-foreground">{row.plot.code}</p>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 font-semibold tabular-nums">
                        {naira(row.amount)}
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${review ? "bg-amber-50 text-amber-900" : confirmed ? "bg-emerald-50 text-emerald-800" : failed ? "bg-rose-50 text-rose-800" : "bg-slate-100 text-slate-700"}`}
                        >
                          {review
                            ? "Under review"
                            : confirmed
                              ? "Confirmed"
                              : failed
                                ? "Unsuccessful"
                                : row.status === "EXPIRED"
                                  ? "Expired"
                                  : "Pending"}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5">
                        <time dateTime={date} className="font-medium">
                          {parts.date}
                          <span className="mt-1 block text-xs font-normal text-muted-foreground">
                            {parts.time} WAT
                          </span>
                        </time>
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setSelectedId(row.id);
                            setError("");
                          }}
                        >
                          Details
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
      {!payments && <div className="space-y-4">{visible.map(renderRecord)}</div>}
      {payments && selected && (
        <Dialog
          open
          onOpenChange={(open) => {
            if (!open) {
              setSelectedId("");
              setError("");
            }
          }}
        >
          <DialogContent className="max-h-[90dvh] w-[calc(100%_-_2rem)] max-w-lg overflow-y-auto rounded-2xl">
            <DialogHeader>
              <DialogTitle>Payment details</DialogTitle>
              <DialogDescription>Reservation fee, access dates and receipt.</DialogDescription>
            </DialogHeader>
            {renderRecord(selected)}
          </DialogContent>
        </Dialog>
      )}
      {!records.loading && !records.error && !visible.length && (
        <div className="surface p-8">
          <h3 className="text-xl">
            {records.data?.items.length
              ? "No reservations match these filters."
              : "You haven’t reserved any plots yet."}
          </h3>
          <p className="mt-3 text-sm text-slate-700">
            {records.data?.items.length
              ? "Try another search, state or stage."
              : "Choose a plot and complete its reservation checkout."}
          </p>
          {!records.data?.items.length && (
            <Button className="mt-5" asChild>
              <Link href="/dashboard/explore">Explore plots</Link>
            </Button>
          )}
        </div>
      )}
      {payments && !!records.data?.total && (
        <nav
          aria-label="Payments pagination"
          className="mt-5 flex flex-wrap items-center justify-center gap-4"
        >
          <Button
            size="sm"
            variant="outline"
            disabled={records.loading || !cursor}
            onClick={() => setCursors(cursors.slice(0, -1))}
          >
            Previous
          </Button>
          <span className="text-sm text-muted-foreground" aria-live="polite">
            Page {cursors.length + 1} of {Math.ceil(records.data.total / 10)}
          </span>
          <Button
            size="sm"
            variant="outline"
            disabled={records.loading || !records.data.nextCursor}
            onClick={() => {
              if (records.data?.nextCursor) setCursors([...cursors, records.data.nextCursor]);
            }}
          >
            Next
          </Button>
        </nav>
      )}
      {!payments && (cursor || records.data?.nextCursor) && (
        <div className="mt-4 flex gap-3">
          {cursor && (
            <Button variant="outline" onClick={() => setCursors([])}>
              First page
            </Button>
          )}
          {records.data?.nextCursor && (
            <Button variant="outline" onClick={() => setCursors([records.data!.nextCursor!])}>
              More records
            </Button>
          )}
        </div>
      )}
    </section>
  );
}

function ReservationDate({ label, value }: { label: string; value: string }) {
  const parts = reservationDateParts(value);
  return (
    <div>
      <dt className="text-xs font-medium text-slate-600">{label}</dt>
      <dd className="mt-2">
        <time dateTime={value}>
          <span className="block text-sm font-semibold text-slate-900">{parts.date}</span>
          <span className="mt-1 block text-xs text-slate-600">{parts.time} WAT</span>
        </time>
      </dd>
    </div>
  );
}
