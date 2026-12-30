"use client";
import Link from "next/link";
import { ArrowLeft, Download } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { downloadDocument } from "@/lib/document-api";
import { propertyNaira as naira, usePropertyResource } from "@/lib/property-api";
import { instalmentDate, purchasePlans, type Purchase } from "@/lib/purchase-api";
import { BuyerCheckoutButton } from "./BuyerPaymentRecords";
import { LandProgressCustomer } from "./LandProgress";

export default function PlotRecord({ code }: { code: string }) {
  const record = usePropertyResource<Purchase>(`/purchases/${encodeURIComponent(code)}`);
  const row = record.data;
  return (
    <>
      <Link
        href="/dashboard/library"
        className="mb-5 inline-flex items-center gap-2 text-sm font-semibold"
      >
        <ArrowLeft size={16} /> Back to Land Voucher
      </Link>
      {record.loading && <p role="status">Loading purchase record…</p>}
      {record.error && (
        <div className="surface p-5" role="alert">
          <p>{record.error}</p>
          <Button variant="outline" className="mt-3" onClick={record.refresh}>
            Try again
          </Button>
        </div>
      )}
      {row && (
        <>
          <p className="eyebrow">{row.plot.code}</p>
          <h1 className="page-title">{row.plot.title}</h1>
          <p className="page-subtitle">
            {row.plot.location}, {row.plot.state}
          </p>
          <div className="mt-7 grid gap-4 sm:grid-cols-3">
            {[
              ["Purchase plan", purchasePlans[row.plan]],
              ["Amount confirmed", naira(row.paid)],
              ["Outstanding balance", naira(Math.max(0, row.total - row.paid))],
            ].map(([label, value]) => (
              <div className="surface p-5" key={label}>
                <p className="text-sm text-muted-foreground">{label}</p>
                <p className="mt-2 text-xl font-semibold">{value}</p>
              </div>
            ))}
          </div>
          <section className="surface mt-6 p-5 sm:p-7">
            <h2 className="text-xl font-semibold">Payment schedule</h2>
            {row.plan === "Pending" && <p className="mt-3 text-sm">MIRAI will publish your agreed schedule here.</p>}
            <p className="mt-2 text-sm text-muted-foreground">
              Submit your transfer reference after paying. Staff confirm each payment before it appears on your balance.
            </p>
            <ul className="mt-4 divide-y">
              {row.instalments.map((item) => {
                const status = item.payment?.status;
                return (
                  <li
                    key={item.id}
                    className="flex flex-wrap items-center justify-between gap-4 py-4"
                  >
                    <div>
                      <p className="font-semibold">
                        Instalment {item.number} · {naira(item.amount)}
                      </p>
                      <p className="mt-1 text-sm text-muted-foreground">
                        Due {instalmentDate(item.dueAt)}
                      </p>
                    </div>
                    {status === "SUCCESS" ? (
                      <Link href="/dashboard/payments" className="text-sm font-semibold underline">
                        Paid · View receipt
                      </Link>
                    ) : status === "REVIEW_REQUIRED" ? (
                      <Link href="/dashboard/payments" className="text-sm font-semibold underline">
                        Payment under review
                      </Link>
                    ) : (
                      <BuyerCheckoutButton
                        target={{ instalmentId: item.id }}
                        resume={status === "PENDING"}
                      />
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
          <LandProgressCustomer code={code} />
          <section className="surface mt-6 p-5 sm:p-7">
            <h2 className="text-xl font-semibold">Allocation and documents</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              {row.allocatedAt
                ? `MIRAI recorded your allocation on ${instalmentDate(row.allocatedAt)}.`
                : row.stage === "Documentation"
                  ? "Your payments are confirmed. MIRAI will share the allocation document once it is ready."
                  : "Your allocation record will appear here after payment and paperwork are complete."}
            </p>
            <div className="mt-4 flex flex-wrap gap-3">
              {row.document && (
                <Button
                  onClick={() => {
                    const file = row.document!;
                    void downloadDocument(`/documents/${file.id}/download`, file.name).catch((e) =>
                      toast.error(e.message),
                    );
                  }}
                >
                  <Download size={16} /> Download allocation document
                </Button>
              )}
              <Button asChild variant="outline">
                <Link href="/dashboard/documents">Open document vault</Link>
              </Button>
            </div>
          </section>
        </>
      )}
    </>
  );
}
