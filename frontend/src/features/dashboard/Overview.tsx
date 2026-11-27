"use client";
import Link from "next/link";
import { ArrowRight, MapPin, Wallet, ShieldCheck, CalendarDays, Plus } from "lucide-react";
import { useSession } from "@/lib/session";
import { EmptyState } from "@/components/mirai/primitives";
import { Button } from "@/components/ui/button";
import { CoOwnershipRecords } from "./CoOwnershipRecords";
import { propertyNaira as naira, usePropertyResource, type CoSummary } from "@/lib/property-api";
import type { ReservationPage } from "@/lib/reservation-api";
import { ReservationSummary } from "./ReservationRecords";

import { instalmentDate, type PurchasePage } from "@/lib/purchase-api";
import { PurchaseCards } from "./PurchaseCards";
import { AnnualAccessStatus } from "@/features/plots/AnnualAccess";
import type { CataloguePaymentPage } from "@/lib/catalogue-access";

const ownershipSteps = [
  { title: "Activate access", detail: "Pay once to explore every plot for a year." },
  { title: "Review the plot", detail: "Check the site findings and listing documents." },
  { title: "Track payments", detail: "Follow your balance and any instalments." },
  { title: "Complete paperwork", detail: "Review and submit the required documents." },
  { title: "Receive allocation", detail: "Find your final records in Land Library." },
];

export default function Overview() {
  const coSummary = usePropertyResource<CoSummary>("/co-ownership/summary");
  const reservations = usePropertyResource<ReservationPage>("/reservations");
  const accessPayments = usePropertyResource<CataloguePaymentPage>("/catalogue-access/payments");
  const session = useSession();
  const purchases = usePropertyResource<PurchasePage>("/purchases");
  const ownedCount = purchases.data?.total || 0;
  const paid =
    (purchases.data?.paid || 0) +
    Number(coSummary.data?.confirmed || 0) +
    (accessPayments.data?.paid || 0);
  const next = purchases.data?.next;

  const showEmptyLand =
    !ownedCount &&
    !purchases.loading &&
    !purchases.error &&
    !reservations.loading &&
    !reservations.error &&
    !reservations.data?.total &&
    !coSummary.loading &&
    !coSummary.error &&
    !coSummary.data?.active &&
    !coSummary.data?.allocated;
  const reservationItems = reservations.data?.items.filter((row) => !row.purchaseId) || [];
  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-5">
        <div>
          <div className="mb-3 text-xs font-medium uppercase tracking-[.2em] text-gold">
            {session?.role === "partner"
              ? "Your co-ownership workspace"
              : session?.role === "developer"
                ? "Your developer workspace"
                : "Your ownership workspace"}
          </div>
          <h1 className="text-3xl md:text-[42px]">
            Hello, {session?.name.trim().split(/\s+/)[0] || "there"}{" "}
            <span
              role="img"
              aria-label="Waving hand"
              className="inline-block align-middle text-[.7em]"
            >
              👋
            </span>
          </h1>
          <p className="mt-3 text-sm text-muted-foreground">
            Manage your plots, payments and ownership progress in one place.
          </p>
        </div>
        <Button asChild variant="outline" className="mt-2">
          <Link href="/dashboard/explore">
            <Plus size={16} />
            Explore plots
          </Link>
        </Button>
      </div>
      <AnnualAccessStatus />
      <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          {
            label: "Plots in your library",
            value: String(
              ownedCount +
                (coSummary.data?.active || 0) +
                (coSummary.data?.allocated || 0) +
                (reservations.data?.stats.active || 0),
            ).padStart(2, "0"),
            Icon: MapPin,
          },
          {
            label: "Total paid",
            value: naira(paid),
            Icon: Wallet,
          },
          {
            label: "Ownership in progress",
            value: String(
              ownedCount -
                (purchases.data?.completed || 0) +
                (reservations.data?.stats.active || 0) +
                (coSummary.data?.active || 0),
            ).padStart(2, "0"),
            Icon: ShieldCheck,
          },
          {
            label: "Next instalment",
            value: next ? naira(next.amount) : "All clear",
            sub: next ? `${instalmentDate(next.dueAt)} · ${next.code}` : "No upcoming payments",
            Icon: CalendarDays,
          },
        ].map(({ label, value, sub, Icon }) => (
          <div key={label} className="surface p-5">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              {label}
              <Icon size={17} strokeWidth={1.5} className="text-low" />
            </div>
            <div className="mt-5 num text-[28px] font-medium tracking-tight">{value}</div>
            {sub && <div className="mt-2 text-xs text-low">{sub}</div>}
          </div>
        ))}
      </div>
      {reservations.data && !!reservationItems.length && (
        <ReservationSummary page={{ ...reservations.data, items: reservationItems }} />
      )}
      {reservations.error && (
        <p role="alert" className="mt-5 flex flex-wrap items-center gap-3 text-sm text-red-800">
          Could not load reservations.
          <Button size="sm" variant="outline" onClick={reservations.refresh}>
            Try again
          </Button>
        </p>
      )}
      <CoOwnershipRecords compact />
      {purchases.error && (
        <p className="mt-5 flex items-center gap-3 text-sm text-red-800" role="alert">
          Could not load purchases.
          <Button size="sm" variant="outline" onClick={purchases.refresh}>
            Try again
          </Button>
        </p>
      )}
      <PurchaseCards items={purchases.data?.items.slice(0, 3) || []} />
      <div className="mt-7 space-y-7 empty:hidden">
        {showEmptyLand && (
          <EmptyState
            title="You haven’t reserved any plots yet."
            cta={
              <Button asChild>
                <Link href="/dashboard/explore">Explore plots</Link>
              </Button>
            }
          />
        )}
      </div>
      <section aria-labelledby="ownership-steps" className="surface mt-7 overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-4">
          <h2 id="ownership-steps" className="text-xl font-semibold">
            Steps to ownership
          </h2>
          <Link
            href="/dashboard/guide"
            className="inline-flex items-center gap-2 text-sm font-semibold text-primary-bright hover:underline"
          >
            Buying guide <ArrowRight size={14} aria-hidden="true" />
          </Link>
        </div>
        <ol className="grid gap-x-5 gap-y-4 p-5 sm:grid-cols-2 xl:grid-cols-5" role="list">
          {ownershipSteps.map((step, index) => (
            <li key={step.title} className="flex items-start gap-3">
              <span
                aria-hidden="true"
                className="grid size-7 shrink-0 place-items-center rounded-full bg-overlay text-xs font-semibold text-primary"
              >
                {index + 1}
              </span>
              <div>
                <h3 className="text-sm font-semibold">{step.title}</h3>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{step.detail}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>
    </>
  );
}
