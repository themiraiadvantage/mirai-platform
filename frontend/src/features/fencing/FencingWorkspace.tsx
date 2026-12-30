"use client";
import { useEffect, useState, type FormEvent } from "react";
import {
  Fence,
  RefreshCw,
  MapPin,
  Inbox,
  Check,
  ArrowUpRight,
  SlidersHorizontal,
  Send,
  LoaderCircle,
} from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { post, propertyNaira as naira, usePropertyResource } from "@/lib/property-api";
import { reservationDate } from "@/lib/reservation-api";
import { PaymentPagination } from "@/features/dashboard/AdminPaymentTable";
import { BuyerCheckoutButton } from "@/features/dashboard/BuyerPaymentRecords";
import { instalmentDate } from "@/lib/purchase-api";

import styles from "./fencing.module.css";

type Plot = { id: string; code: string; title: string; location: string };
export type FencingRequest = {
  id: string;
  plot: Plot | null;
  siteLocation: string;
  buyer?: { name: string; email: string };
  service: string;
  notes: string;
  scope: string;
  status: string;
  base: number | null;
  buffer: number | null;
  total: number | null;
  markup?: number | null;
  instalments?: { id: string; number: number; amount: number; dueAt: string; status: string }[];
  version: number;
  createdAt: string;
  acceptedAt: string | null;
};
const services: Record<string, string> = {
  BOTH: "Fencing & tagging",
  FENCING: "Fencing only",
  TAGGING: "Tagging only",
};
const statuses: Record<string, string> = {
  REQUESTED: "Awaiting quote",
  QUOTED: "Quote ready",
  ACCEPTED: "Quote approved",
  IN_PROGRESS: "Work in progress",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
};
type Page = { items: FencingRequest[]; total: number; nextCursor: string | null };

export function FencingWorkspace({ admin = false }: { admin?: boolean }) {
  const [cursors, setCursors] = useState<string[]>([]);
  const [siteLocation, setSiteLocation] = useState("");
  const [service, setService] = useState("BOTH");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const base = admin ? "/admin/fencing-tagging" : "/fencing-tagging";
  const cursor = cursors.at(-1);
  const requests = usePropertyResource<Page>(
    base + (cursor ? `?cursor=${encodeURIComponent(cursor)}` : ""),
  );
  useEffect(() => {
    const refresh = () => {
      requests.refresh();
    };
    window.addEventListener("focus", refresh);
    return () => window.removeEventListener("focus", refresh);
  }, [requests.refresh]);
  async function create(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await post(base, { siteLocation, service, notes });
      setNotes("");
      setSiteLocation("");
      setCursors([]);
      requests.refresh();
      toast.success("Request sent. MIRAI will prepare your quote.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not send request.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className={styles.workspace}>
      <div className={styles.heading}>
        <div>
          <h1>Fencing &amp; Tagging</h1>
          <p>
            {admin
              ? "Prepare service quotes, review approvals and manage work."
              : "Request fencing and plot identification, review your quote and follow the work."}
          </p>
        </div>
        <Button
          variant="outline"
          className={styles.secondaryButton}
          disabled={requests.loading}
          onClick={() => {
            requests.refresh();
          }}
        >
          <RefreshCw size={16} aria-hidden="true" /> Refresh
        </Button>
      </div>
      <div className={styles.policy}>
        <span className={styles.policyIcon}>
          <Fence size={20} aria-hidden="true" />
        </span>
        <div>
          <strong>Transparent quotes, with a 30% buffer included</strong>
          <p>
            {admin
              ? "Enter the base cost. The buffer is calculated automatically and shown to the buyer before approval."
              : "Review the base cost, buffer and full scope before you approve any work."}
          </p>
        </div>
      </div>
      {!admin && (
        <div className={styles.requestLayout}>
          <section className={styles.formPanel}>
            <div className={styles.panelHead}>
              <h2>Request a quote</h2>
              <p>
                Choose a service and share any site details. You can request a quote at any time.
              </p>
            </div>
            <div className={styles.formBody}>
              <form onSubmit={(e) => void create(e)} className="mt-5 space-y-5">
                <div className="grid gap-5 sm:grid-cols-2">
                  <label className="block text-sm font-medium">
                    Site location{" "}
                    <span className="font-normal text-muted-foreground">(optional)</span>
                    <input
                      className="mt-2 w-full rounded-lg border bg-background p-3"
                      maxLength={300}
                      value={siteLocation}
                      disabled={busy}
                      placeholder="Area, address or landmark"
                      onChange={(e) => setSiteLocation(e.target.value)}
                    />
                  </label>
                  <label className="block text-sm font-medium">
                    Service <span className="text-red-600">*</span>
                    <select
                      className="mt-2 w-full rounded-lg border bg-background p-3"
                      value={service}
                      disabled={busy}
                      onChange={(e) => setService(e.target.value)}
                    >
                      {Object.entries(services).map(([value, label]) => (
                        <option key={value} value={value}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                <label className="block text-sm font-medium">
                  Notes <span className="font-normal text-muted-foreground">(optional)</span>
                  <textarea
                    className="mt-2 w-full rounded-lg border bg-background p-3 font-normal"
                    rows={3}
                    maxLength={2000}
                    value={notes}
                    disabled={busy}
                    placeholder="Share your preferences or any site access details."
                    onChange={(e) => setNotes(e.target.value)}
                  />
                </label>
                {error && (
                  <p role="alert" className="text-sm text-red-700">
                    {error}
                  </p>
                )}
                <div className={styles.formFooter}>
                  <p>No charge when you send a request.</p>
                  <Button className={styles.primaryButton} type="submit" disabled={busy}>
                    {busy ? (
                      <LoaderCircle size={15} className="animate-spin" aria-hidden="true" />
                    ) : (
                      <Send size={15} aria-hidden="true" />
                    )}
                    {busy ? "Sending…" : "Request quote"}
                  </Button>
                </div>
              </form>
            </div>
          </section>
          <aside className={styles.guide} aria-label="How the service works">
            <h3>What happens next</h3>
            <ol>
              {[
                [
                  "Receive your quote",
                  "We review your requirements and prepare the scope and cost.",
                ],
                ["Review and approve", "See the base cost, 30% buffer and total before deciding."],
                ["Follow the work", "Get updates as work starts and reaches completion."],
              ].map(([title, description], index) => (
                <li key={title}>
                  <span>{index + 1}</span>
                  <div>
                    <strong>{title}</strong>
                    <p>{description}</p>
                  </div>
                </li>
              ))}
            </ol>
          </aside>
        </div>
      )}
      <section aria-label="Service requests">
        <div className={styles.listHeading}>
          <h2>
            {admin ? "Buyer requests" : "Your requests"}
            {requests.data && <span className={styles.count}>{requests.data.total}</span>}
          </h2>
          <span className={styles.listHint}>Most recent first</span>
        </div>
        {requests.loading && !requests.data && (
          <p role="status" className="py-5 text-sm">
            Loading requests…
          </p>
        )}
        {requests.error && (
          <p role="alert" className="py-5 text-sm text-red-700">
            {requests.error}
          </p>
        )}
        <div className={styles.list}>
          {admin && !!requests.data?.items.length && (
            <div className={styles.columns} aria-hidden="true">
              <span>Buyer</span>
              <span>Site & service</span>
              <span>Status</span>
              <span>Quote total</span>
              <span>Action</span>
            </div>
          )}
          {!requests.loading && !requests.error && !requests.data?.items.length && (
            <div className={styles.empty}>
              <span className={styles.emptyIcon}>
                <Inbox size={24} aria-hidden="true" />
              </span>
              <h3>
                {admin ? "No requests to review yet" : "Your service requests will appear here"}
              </h3>
              <p>
                {admin
                  ? "When a buyer requests fencing or tagging, you can prepare a quote and manage progress here."
                  : "Send a request above to get started. Your quotes, approvals and work updates will stay together here."}
              </p>
            </div>
          )}
          {requests.data?.items.map((request) => (
            <RequestRecord
              key={`${request.id}-${request.version}`}
              request={request}
              admin={admin}
              updated={requests.refresh}
            />
          ))}
        </div>
        <PaymentPagination
          label="Fencing and tagging pagination"
          page={cursors.length + 1}
          pageSize={10}
          total={requests.data?.total}
          count={requests.data?.items.length || 0}
          loading={requests.loading}
          hasNext={!!requests.data?.nextCursor}
          previous={() => setCursors((value) => value.slice(0, -1))}
          next={() => {
            if (requests.data?.nextCursor)
              setCursors((value) => [...value, requests.data!.nextCursor!]);
          }}
        />
      </section>
    </div>
  );
}

function RequestRecord({
  request: row,
  admin,
  updated,
}: {
  request: FencingRequest;
  admin: boolean;
  updated: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const [amount, setAmount] = useState(row.base?.toString() || "");
  const [scope, setScope] = useState(row.scope);
  const [approved, setApproved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const buffer = Math.round(Math.round(Number(amount) * 100) * 0.3) / 100;
  async function action(action: string) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await post(`${admin ? "/admin" : ""}/fencing-tagging/${row.id}`, {
        action,
        version: row.version,
        ...(action === "quote" ? { amount: Number(amount), scope } : {}),
      });
      toast.success(action === "quote" ? "Quote sent to the buyer" : "Request updated");
      setExpanded(false);
      updated();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not update request.");
    } finally {
      setBusy(false);
    }
  }
  const details = (
    <div className={styles.detail + " space-y-5"}>
      {row.status !== "CANCELLED" && (
        <div className={styles.progress} aria-label="Request progress">
          {["REQUESTED", "QUOTED", "ACCEPTED", "IN_PROGRESS", "COMPLETED"].map(
            (status, index, steps) => (
              <span key={status} data-reached={steps.indexOf(row.status) >= index}>
                <i>
                  {steps.indexOf(row.status) > index ? (
                    <Check size={10} aria-hidden="true" />
                  ) : (
                    index + 1
                  )}
                </i>
                {["Requested", "Quoted", "Approved", "In progress", "Completed"][index]}
              </span>
            ),
          )}
        </div>
      )}
      {row.notes && (
        <div>
          <h4 className="text-sm font-semibold">{admin ? "Buyer notes" : "Your notes"}</h4>
          <p className="mt-2 whitespace-pre-wrap break-words text-sm text-muted-foreground">
            {row.notes}
          </p>
        </div>
      )}
      {row.total !== null && (
        <>
          <div className={styles.quote}>
            {[
              ["Fencing and tagging cost (includes 30%)", (row.base ?? 0) + (row.buffer ?? 0)],
              ["Transaction markup (18%)", row.markup],
              ["Total quote", row.total],
            ].map(([label, value]) => (
              <div key={String(label)}>
                <p className="text-xs text-muted-foreground">{label}</p>
                <p className="mt-1 text-lg font-semibold">{naira(Number(value))}</p>
              </div>
            ))}
          </div>
          <div>
            <h4 className="text-sm font-semibold">Scope of work</h4>
            <p className="mt-2 whitespace-pre-wrap break-words text-sm text-muted-foreground">
              {row.scope}
            </p>
          </div>
          <p className="text-xs text-muted-foreground">
            Approving a quote does not charge your account or record a payment.
          </p>
          {!!row.instalments?.length && <section>
            <h4 className="font-semibold">12 monthly installments</h4>
            <ul className="divide-y">{row.instalments.map((i) => <li key={i.id} className="flex flex-wrap items-center justify-between gap-3 py-2">
              <span>{i.number}. {instalmentDate(i.dueAt)} · {naira(i.amount)}</span>
              {!admin && i.status === "OUTSTANDING" ? <BuyerCheckoutButton target={{ fencingInstalmentId: i.id }} /> : <span>{i.status}</span>}
            </li>)}</ul>
          </section>}
        </>
      )}
      {admin && ["REQUESTED", "QUOTED"].includes(row.status) && (
        <form
          className={styles.quoteForm + " space-y-4"}
          onSubmit={(e) => {
            e.preventDefault();
            void action("quote");
          }}
        >
          <label className="block text-sm font-medium">
            Base quote (₦) <span className="text-red-600">*</span>
            <input
              required
              type="number"
              min="0.01"
              max="10000000000"
              step="0.01"
              disabled={busy}
              className="mt-2 w-full rounded-lg border p-3 sm:max-w-sm"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
          </label>
          {Number(amount) > 0 && (
            <p className={styles.quotePreview}>
              Fencing allowance: {naira(buffer)} · Total including 18% markup:{" "}
              <strong className="text-foreground">{naira((Number(amount) + buffer) * 1.18)}</strong>
            </p>
          )}
          <label className="block text-sm font-medium">
            Scope of work <span className="text-red-600">*</span>
            <textarea
              required
              minLength={5}
              maxLength={3000}
              rows={3}
              disabled={busy}
              className="mt-2 w-full rounded-lg border p-3 font-normal"
              value={scope}
              placeholder="Describe the fencing, tagging, materials and work included."
              onChange={(e) => setScope(e.target.value)}
            />
          </label>
          <Button className={styles.primaryButton} disabled={busy}>
            {busy ? (
              <LoaderCircle size={15} className="animate-spin" aria-hidden="true" />
            ) : (
              <Send size={15} aria-hidden="true" />
            )}
            {busy ? "Saving…" : row.status === "QUOTED" ? "Update quote" : "Send quote"}
          </Button>
        </form>
      )}
      {!admin && row.status === "QUOTED" && (
        <div className={styles.approval + " space-y-4"}>
          <label className="flex items-start gap-3 text-sm">
            <input
              type="checkbox"
              className="mt-1"
              checked={approved}
              disabled={busy}
              onChange={(e) => setApproved(e.target.checked)}
            />
            I approve the scope of work and the total quote of {naira(row.total || 0)}, including
            the 30% buffer.
          </label>
          <Button
            className={styles.primaryButton}
            disabled={busy || !approved}
            onClick={() => void action("accept")}
          >
            {busy ? (
              <LoaderCircle size={15} className="animate-spin" aria-hidden="true" />
            ) : (
              <Check size={15} aria-hidden="true" />
            )}
            {busy ? "Saving…" : "Approve quote"}
          </Button>
        </div>
      )}
      <div className="flex flex-wrap gap-3">
        {admin && row.status === "ACCEPTED" && (
          <Button
            className={styles.primaryButton}
            disabled={busy}
            onClick={() => void action("start")}
          >
            Mark work started
          </Button>
        )}
        {admin && row.status === "IN_PROGRESS" && (
          <Button
            className={styles.primaryButton}
            disabled={busy}
            onClick={() => void action("complete")}
          >
            Mark completed
          </Button>
        )}
        {["REQUESTED", "QUOTED", ...(admin ? ["ACCEPTED"] : [])].includes(row.status) && (
          <Button
            className={styles.dangerButton}
            variant="ghost"
            disabled={busy}
            onClick={() => void action("cancel")}
          >
            Cancel request
          </Button>
        )}
      </div>
      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}
    </div>
  );
  return (
    <Dialog
      open={expanded}
      onOpenChange={(open) => {
        if (!busy) setExpanded(open);
      }}
    >
      <article className={styles.record}>
        {admin ? (
          <div className={styles.adminSummary}>
            <div>
              <div className={styles.member}>
                <span className={styles.memberAvatar} aria-hidden="true">
                  {(row.buyer?.name || "B")
                    .split(/\s+/)
                    .map((word) => word[0])
                    .slice(0, 2)
                    .join("")}
                </span>
                <div>
                  <strong>{row.buyer?.name || "Buyer"}</strong>
                  <span className={styles.subtext}>{row.buyer?.email}</span>
                </div>
              </div>
            </div>
            <div>
              <strong>{row.plot?.code || row.siteLocation || "Location to be confirmed"}</strong>
              <span className={styles.subtext}>{services[row.service]}</span>
            </div>
            <div>
              <span className={styles.status} data-status={row.status}>
                {statuses[row.status]}
              </span>
              <span className={styles.subtext}>{reservationDate(row.createdAt)}</span>
            </div>
            <div>
              <strong>{row.total !== null ? naira(row.total) : "Not quoted"}</strong>
              <span className={styles.subtext}>
                {row.total !== null ? "Includes 30% buffer" : "Prepare a quote"}
              </span>
            </div>
            <DialogTrigger asChild>
              <Button
                className={styles.secondaryButton}
                variant="outline"
                size="sm"
                onClick={() => setError("")}
              >
                <SlidersHorizontal size={14} aria-hidden="true" /> Manage request
              </Button>
            </DialogTrigger>
          </div>
        ) : (
          <div className={styles.buyerSummary}>
            <div className={styles.buyerPlot}>
              <span className={styles.plotIcon}>
                <MapPin size={20} aria-hidden="true" />
              </span>
              <div>
                <h3>{row.plot?.title || row.siteLocation || "Fencing & tagging request"}</h3>
                <span className={styles.subtext}>
                  {row.plot?.code ? `${row.plot.code} · ` : ""}
                  {services[row.service]}
                </span>
                <span className={styles.subtext}>{reservationDate(row.createdAt)}</span>
              </div>
            </div>
            <div className={styles.rowActions}>
              <span className={styles.status} data-status={row.status}>
                {statuses[row.status]}
              </span>
              <DialogTrigger asChild>
                <Button
                  className={
                    row.status === "QUOTED" ? styles.primaryButton : styles.secondaryButton
                  }
                  variant={row.status === "QUOTED" ? "default" : "outline"}
                  size="sm"
                  onClick={() => setError("")}
                >
                  View request <ArrowUpRight size={15} aria-hidden="true" />
                </Button>
              </DialogTrigger>
            </div>
          </div>
        )}
      </article>
      <DialogContent className={styles.workspace + " " + styles.dialog}>
        <DialogHeader className={styles.dialogHeader}>
          <DialogTitle>{admin ? "Manage request" : "Request details"}</DialogTitle>
          <DialogDescription>
            {services[row.service]} ·{" "}
            {row.plot?.code || row.siteLocation || "Location to be confirmed"}
          </DialogDescription>
        </DialogHeader>
        <div className={styles.dialogBody}>
          <dl className={styles.requestContext}>
            {admin ? (
              <div>
                <dt>Buyer</dt>
                <dd>
                  {row.buyer?.name || "Buyer"}
                  <span>{row.buyer?.email}</span>
                </dd>
              </div>
            ) : (
              <div>
                <dt>Service</dt>
                <dd>{services[row.service]}</dd>
              </div>
            )}
            <div>
              <dt>Site location</dt>
              <dd>{row.siteLocation || row.plot?.location || "To be confirmed"}</dd>
            </div>
            <div>
              <dt>Requested</dt>
              <dd>{reservationDate(row.createdAt)}</dd>
            </div>
            <div>
              <dt>Current status</dt>
              <dd>
                <span className={styles.status} data-status={row.status}>
                  {statuses[row.status]}
                </span>
              </dd>
            </div>
          </dl>
          {details}
        </div>
        <div className={styles.dialogFooter}>
          <p>
            {admin
              ? "The buyer receives a notification when you update this request."
              : "View your quote and follow the progress of your request."}
          </p>
          <Button
            type="button"
            variant="outline"
            className={styles.secondaryButton}
            disabled={busy}
            onClick={() => setExpanded(false)}
          >
            Close request
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
