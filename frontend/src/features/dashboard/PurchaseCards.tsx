import Link from "next/link";
import { Button } from "@/components/ui/button";
import { matchesLibraryFilters, type LibraryFilters } from "@/lib/library-filters";
import { propertyNaira as naira } from "@/lib/property-api";
import type { Purchase } from "@/lib/purchase-api";

const labels = {
  Payment: "Payment in progress",
  Documentation: "Awaiting documents",
  Complete: "Allocated",
};

export function PurchaseCards({
  items,
  filters,
  clearFilters,
}: {
  items: Purchase[];
  filters?: LibraryFilters;
  clearFilters?: () => void;
}) {
  if (!items.length) return null;
  const visible = items.filter((row) => matchesLibraryFilters(row.plot, row.stage, filters));
  return (
    <section className="mt-6" aria-label="Plot purchases">
      <h2 className="mb-4 text-xl font-semibold">Your plot purchases</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        {visible.map((row) => (
          <article key={row.id} className="surface p-5">
            <p className="font-mono text-sm text-primary-bright">{row.plot.code}</p>
            <h3 className="mt-2 text-lg font-semibold">{row.plot.title}</h3>
            <p className="mt-2 text-sm text-muted-foreground">
              {row.plot.location}, {row.plot.state}
            </p>
            <p className="mt-3 text-sm">
              {labels[row.stage]} · {naira(row.paid)} paid of {naira(row.total)}
            </p>
            <Button variant="outline" asChild className="mt-4">
              <Link href={`/dashboard/plots/${encodeURIComponent(row.plot.code)}`}>
                Open record
              </Link>
            </Button>
          </article>
        ))}
      </div>
      {!visible.length && (
        <div className="space-y-3 text-sm text-muted-foreground">
          <p>No purchases match these filters.</p>
          {clearFilters && (
            <Button variant="outline" onClick={clearFilters}>
              Clear filters
            </Button>
          )}
        </div>
      )}
    </section>
  );
}
