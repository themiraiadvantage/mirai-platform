import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";

export function AdminPaymentTable({
  caption,
  headings,
  rows,
}: {
  caption: string;
  headings: string[];
  rows: { id: string; cells: ReactNode[] }[];
}) {
  return (
    <div
      className="admin-payment-records mt-5 max-h-[32rem] overflow-y-auto rounded-xl border"
      role="region"
      aria-label={caption}
      tabIndex={0}
    >
      <table className="admin-table admin-payment-table">
        <caption className="sr-only">{caption}</caption>
        <thead className="sticky top-0 z-10">
          <tr>
            {headings.map((heading) => (
              <th key={heading} scope="col">
                {heading}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id}>
              {row.cells.map((cell, index) => (
                <td key={headings[index]} data-label={headings[index]}>
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function PaymentPagination({
  label,
  page,
  total,
  pageSize,
  count,
  loading,
  hasNext,
  previous,
  next,
}: {
  label: string;
  page: number;
  total?: number;
  pageSize: number;
  count: number;
  loading: boolean;
  hasNext: boolean;
  previous: () => void;
  next: () => void;
}) {
  if (!count && page === 1) return null;
  return (
    <nav
      aria-label={label}
      className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t pt-4"
    >
      <span className="text-sm text-muted-foreground" aria-live="polite">
        Page {page}
        {total !== undefined ? ` of ${Math.max(1, Math.ceil(total / pageSize))}` : ""}
        {count > 0 && ` · Showing ${(page - 1) * pageSize + 1}–${(page - 1) * pageSize + count}`}
        {total !== undefined && ` of ${total} records`}
      </span>
      <div className="flex gap-2">
        <Button variant="outline" size="sm" disabled={loading || page === 1} onClick={previous}>
          Previous
        </Button>
        <Button variant="outline" size="sm" disabled={loading || !hasNext} onClick={next}>
          Next
        </Button>
      </div>
    </nav>
  );
}
