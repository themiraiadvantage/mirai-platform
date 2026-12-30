"use client";
import { useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { post, propertyNaira as naira, usePropertyResource } from "@/lib/property-api";
import { instalmentDate, purchasePlans, type Purchase } from "@/lib/purchase-api";
import { LandProgressAdmin } from "@/features/dashboard/LandProgress";

type PlanDetails = {
  record: Purchase | null;
  plans: Purchase["plan"][];
  documents: { id: string; name: string }[];
};

export function AdminPurchase({ reservation }: { reservation: { id: string } }) {
  const path = `/admin/purchases/${reservation.id}/schedule`;
  const details = usePropertyResource<PlanDetails>(path);
  const [plan, setPlan] = useState("");
  const [firstDue, setFirstDue] = useState("");
  const [documentId, setDocumentId] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const record = details.data?.record;

  async function save(allocation: boolean) {
    setBusy(true);
    setError("");
    try {
      await post(
        allocation ? path + "/allocation" : path,
        allocation ? { documentId } : { plan, firstDue },
      );
      details.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not update the purchase.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="mt-6 border-t pt-5">
      <h3 className="text-lg font-semibold">Purchase schedule</h3>
      {details.loading && (
        <p className="mt-2 text-sm" role="status">
          Loading purchase…
        </p>
      )}
      {(details.error || error) && (
        <div className="mt-2 text-sm text-red-800" role="alert">
          <p>{details.error || error}</p>
          {details.error && (
            <Button variant="outline" className="mt-2" onClick={details.refresh}>
              Try again
            </Button>
          )}
        </div>
      )}
      {details.data && !record && (
        <form
          className="mt-3 space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            void save(false);
          }}
        >
          <p className="text-sm text-muted-foreground">
            Issue the agreed plan using the saved transaction prices and 18% markup.
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="grid gap-1 text-sm font-medium">
              Payment plan
              <select
                className="filter-select"
                required
                value={plan}
                onChange={(e) => setPlan(e.target.value)}
              >
                <option value="">Select a plan</option>
                {details.data.plans.map((value) => (
                  <option key={value} value={value}>
                    {purchasePlans[value]}
                  </option>
                ))}
              </select>
            </label>
            <label className="grid gap-1 text-sm font-medium">
              First due date
              <Input
                required
                type="date"
                value={firstDue}
                onChange={(e) => setFirstDue(e.target.value)}
              />
            </label>
          </div>
          <Button type="submit" disabled={busy || details.loading || !details.data.plans.length}>
            {busy ? "Issuing…" : "Issue purchase schedule"}
          </Button>
        </form>
      )}
      {record && (
        <>
          <p className="mt-2 text-sm">
            {purchasePlans[record.plan]} · {naira(record.paid)} confirmed of {naira(record.total)}
          </p>
          <ul className="my-3 divide-y text-sm">
            {record.instalments.map((i) => (
              <li key={i.id} className="flex justify-between gap-3 py-2">
                <span>
                  {i.number}. {instalmentDate(i.dueAt)} · {naira(i.amount)}
                </span>
                <span>
                  {i.payment?.status === "SUCCESS"
                    ? "Confirmed"
                    : i.payment?.status === "REVIEW_REQUIRED"
                      ? "Needs review"
                      : "Outstanding"}
                </span>
              </li>
            ))}
          </ul>
          {record.stage === "Documentation" && (
            <form
              className="space-y-3"
              onSubmit={(e) => {
                e.preventDefault();
                void save(true);
              }}
            >
              {!details.data?.documents.length ? (
                <p className="text-sm">
                  <Link className="underline" href="/admin/documents">
                    Upload a private PDF
                  </Link>{" "}
                  assigned to this buyer and plot first.
                </p>
              ) : (
                <>
                  <label className="grid gap-1 text-sm font-medium">
                    Allocation document
                    <select
                      required
                      className="filter-select"
                      value={documentId}
                      onChange={(e) => setDocumentId(e.target.value)}
                    >
                      <option value="">Choose a buyer document</option>
                      {details.data.documents.map((doc) => (
                        <option key={doc.id} value={doc.id}>
                          {doc.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <Button type="submit" disabled={busy || details.loading}>
                    {busy ? "Recording…" : "Record allocation"}
                  </Button>
                </>
              )}
            </form>
          )}
          {record.allocatedAt && (
            <p className="text-sm">
              Allocated on {instalmentDate(record.allocatedAt)} · {record.document?.name}
            </p>
          )}
        </>
      )}
      <LandProgressAdmin purchaseId={reservation.id} />
    </section>
  );
}
