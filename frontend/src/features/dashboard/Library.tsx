"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { EmptyState } from "@/components/mirai/primitives";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CoOwnershipRecords } from "./CoOwnershipRecords";
import { usePropertyResource, type CoSummary } from "@/lib/property-api";
import { ReservationRecords } from "./ReservationRecords";
import type { ReservationPage } from "@/lib/reservation-api";
import { SavedPlotsGrid } from "./SavedPlotsGrid";
import { useSavedPlots } from "@/components/mirai/SavedPlots";
import { NIGERIA_STATES } from "@/lib/nigeria-map";
import type { PurchasePage } from "@/lib/purchase-api";
import { PurchaseCards } from "./PurchaseCards";

const stages = ["Reservation", "Payment", "Documentation", "Complete"];

export default function Library() {
  const [purchaseCursor, setPurchaseCursor] = useState("");
  const purchases = usePropertyResource<PurchasePage>(
    purchaseCursor ? "/purchases?cursor=" + encodeURIComponent(purchaseCursor) : "/purchases",
  );
  const savedPlots = useSavedPlots();
  const reservations = usePropertyResource<ReservationPage>("/reservations");
  const reservationCount = reservations.data?.stats.active || 0;
  const coSummary = usePropertyResource<CoSummary>("/co-ownership/summary");
  const coCount = (coSummary.data?.active || 0) + (coSummary.data?.allocated || 0);
  const [q, setQ] = useState(""),
    [state, setState] = useState(""),
    [stage, setStage] = useState(""),
    [saved, setSaved] = useState(false);
  useEffect(() => {
    setQ(new URLSearchParams(window.location.search).get("q") || "");
  }, []);
  return (
    <>
      <p className="eyebrow">A place for every plot</p>
      <h1 className="page-title">Your Land Library</h1>
      <p className="page-subtitle">
        The complete picture of your land. From first reservation to final deed.
      </p>
      <div className="mt-8 flex gap-6 border-b border-border">
        <button
          className={`pb-4 text-sm ${!saved ? "border-b-2 border-gold text-gold" : "text-low"}`}
          onClick={() => setSaved(false)}
        >
          Owned & reserved{" "}
          <span className="ml-2 text-xs">
            {(purchases.data?.total || 0) + coCount + reservationCount}
          </span>
        </button>
        <button
          className={`pb-4 text-sm ${saved ? "border-b-2 border-gold text-gold" : "text-low"}`}
          onClick={() => {
            setSaved(true);
            setStage("");
          }}
        >
          Saved plots{" "}
          <span className="ml-2 text-xs">{savedPlots.loading ? "…" : savedPlots.ids.length}</span>
        </button>
      </div>
      <div className="my-6 flex flex-wrap gap-3">
        <Input
          className="max-w-xs"
          aria-label="Search library"
          placeholder="Search plot code or location…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <select
          aria-label="Filter state"
          className="filter-select"
          value={state}
          onChange={(e) => setState(e.target.value)}
        >
          <option value="">All states</option>
          {NIGERIA_STATES.map((value) => (
            <option key={value}>{value}</option>
          ))}
        </select>
        {!saved && (
          <select
            aria-label="Filter stage"
            className="filter-select"
            value={stage}
            onChange={(e) => setStage(e.target.value)}
          >
            <option value="">All stages</option>
            {stages.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        )}
      </div>
      {!saved && (
        <>
          {purchases.loading && <p role="status">Loading purchases…</p>}
          {purchases.error && (
            <div role="alert" className="surface p-5">
              <p>{purchases.error}</p>
              <Button className="mt-3" variant="outline" onClick={purchases.refresh}>
                Try again
              </Button>
            </div>
          )}
          <PurchaseCards
            items={purchases.data?.items || []}
            filters={{ query: q, state, stage }}
            clearFilters={() => {
              setQ("");
              setState("");
              setStage("");
            }}
          />
          {(purchaseCursor || purchases.data?.nextCursor) && (
            <div className="mt-4 flex gap-3">
              {purchaseCursor && (
                <Button variant="outline" onClick={() => setPurchaseCursor("")}>
                  First purchase page
                </Button>
              )}
              {purchases.data?.nextCursor && (
                <Button
                  variant="outline"
                  onClick={() => setPurchaseCursor(purchases.data!.nextCursor!)}
                >
                  More purchases
                </Button>
              )}
            </div>
          )}
          <ReservationRecords libraryFilters={{ query: q, state, stage }} />
          <CoOwnershipRecords libraryFilters={{ query: q, state, stage }} />
        </>
      )}
      {saved && (
        <SavedPlotsGrid
          query={q}
          state={state}
          clearFilters={() => {
            setQ("");
            setState("");
          }}
        />
      )}
      {!saved &&
        !purchases.loading &&
        !purchases.error &&
        !purchases.data?.total &&
        !reservations.loading &&
        !reservations.error &&
        !reservations.data?.total &&
        !coSummary.loading &&
        !coSummary.error &&
        !coCount && (
          <div className="py-4">
            <EmptyState
              title="You haven’t reserved any plots yet."
              cta={
                <Button asChild>
                  <Link href="/dashboard/explore">Explore plots</Link>
                </Button>
              }
            />
          </div>
        )}
    </>
  );
}
