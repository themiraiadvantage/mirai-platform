"use client";
import { BuyerPersonalDetails } from "./BuyerPersonalDetails";
import { ReservationRecords } from "./ReservationRecords";
import { CoOwnershipRecords } from "./CoOwnershipRecords";
import { post, usePropertyResource, type CoSummary } from "@/lib/property-api";
import Link from "next/link";
import { useState } from "react";
import { FileText, Download } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { EmptyState } from "@/components/mirai/primitives";
import type { ReservationPage } from "@/lib/reservation-api";
import { downloadDocument } from "@/lib/document-api";
import { reservationDate } from "@/lib/reservation-api";

import { BuyerPaymentRecords } from "./BuyerPaymentRecords";
import { CataloguePaymentRecords } from "./CataloguePaymentRecords";
import { AnnualAccessStatus } from "@/features/plots/AnnualAccess";

export { NotificationInbox as Notifications } from "./NotificationInbox";

export function Payments() {
  return (
    <>
      <p className="eyebrow">A record for every naira</p>
      <h1 className="page-title">Payments & receipts</h1>
      <p className="page-subtitle">
        Track annual access, purchase instalments and contributions, and download your receipts.
      </p>
      <AnnualAccessStatus />
      <CataloguePaymentRecords />
      <BuyerPaymentRecords />
      <CoOwnershipRecords />
      <details className="mt-6">
        <summary className="cursor-pointer text-sm font-medium">
          Earlier reservation payments
        </summary>
        <ReservationRecords payments />
      </details>
    </>
  );
}

export function Documents() {
  const coSummary = usePropertyResource<CoSummary>("/co-ownership/summary");
  const reservations = usePropertyResource<ReservationPage>("/reservations?status=ACTIVE");
  const [documentCursor, setDocumentCursor] = useState("");
  const assigned = usePropertyResource<{
    items: {
      id: string;
      name: string;
      category: string;
      fileVersion: number;
      createdAt: string;
      updatedAt: string;
      plot: { code: string; title: string };
    }[];
    total: number;
    nextCursor: string | null;
  }>(`/documents${documentCursor ? `?cursor=${documentCursor}` : ""}`);
  return (
    <>
      <p className="eyebrow">Your proof, in one place</p>
      <h1 className="page-title">Document vault</h1>
      <p className="page-subtitle">
        Your plot documents and files shared by MIRAI, together in one place.
      </p>
      <CoOwnershipRecords documents />
      {assigned.error && (
        <div role="alert" className="surface mt-6 p-5">
          <p>{assigned.error}</p>
          <Button variant="outline" className="mt-3" onClick={assigned.refresh}>
            Try again
          </Button>
        </div>
      )}
      {!!assigned.data?.items.length && (
        <section className="surface mt-7 p-6">
          <h2 className="text-2xl">Documents shared with you</h2>
          <p className="mt-3 text-sm text-slate-700">
            Files shared with you by MIRAI for your plot records.
          </p>
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            {assigned.data.items.map((d) => (
              <article key={d.id} className="rounded-xl border p-5">
                <FileText size={20} className="text-amber-800" />
                <p className="mt-3 font-mono text-xs text-amber-800">{d.plot.code}</p>
                <h3 className="mt-2 text-lg font-semibold">{d.name}</h3>
                <p className="mt-2 text-sm text-slate-700">
                  {d.category} · v{d.fileVersion}
                </p>
                <p className="mt-2 text-xs text-slate-700">
                  Uploaded {reservationDate(d.createdAt)}
                </p>
                <Button
                  className="mt-4"
                  variant="outline"
                  onClick={() =>
                    void downloadDocument(`/documents/${d.id}/download`, d.name).catch((e) =>
                      toast.error(e.message),
                    )
                  }
                >
                  <Download size={15} />
                  Download document
                </Button>
              </article>
            ))}
          </div>
          <div className="mt-5 flex gap-3">
            {documentCursor && (
              <Button variant="outline" onClick={() => setDocumentCursor("")}>
                First page
              </Button>
            )}
            {assigned.data.nextCursor && (
              <Button
                variant="outline"
                onClick={() => setDocumentCursor(assigned.data!.nextCursor!)}
              >
                More documents
              </Button>
            )}
          </div>
        </section>
      )}
      {!!reservations.data?.items.length && (
        <section className="surface mt-7 p-6">
          <h2 className="text-2xl">Reserved plot documents</h2>
          <p className="mt-3 text-sm text-slate-700">
            Open the listing documents for your reserved plots. Ownership and allocation documents
            follow the purchase process.
          </p>
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            {reservations.data.items.map((row) => (
              <article key={row.id} className="rounded-xl border p-5">
                <p className="font-mono text-sm text-amber-800">{row.plot.code}</p>
                <h3 className="mt-2 text-lg font-semibold">{row.plot.title}</h3>
                <Button className="mt-4" variant="outline" asChild>
                  <Link href={`/dashboard/explore/${row.plot.code}#listing-documents`}>
                    <FileText size={16} />
                    Open listing documents
                  </Link>
                </Button>
              </article>
            ))}
          </div>
        </section>
      )}
      <div className="mt-8 space-y-5">
        {!assigned.loading &&
          !assigned.error &&
          !reservations.loading &&
          !reservations.error &&
          !coSummary.loading &&
          !coSummary.error &&
          !coSummary.data?.allocated &&
          !reservations.data?.total &&
          !assigned.data?.total && (
            <EmptyState
              title="Documents shared with your account will appear here."
              cta={
                <Button asChild>
                  <Link href="/dashboard/explore">Explore plots</Link>
                </Button>
              }
            />
          )}
      </div>
    </>
  );
}

export { BuyerCoOwnership as Matching } from "./BuyerCoOwnership";

export function Profile() {
  const preferences = usePropertyResource<{ showAnnouncements: boolean }>("/profile/preferences");
  const [saving, setSaving] = useState(false);
  async function save(showAnnouncements: boolean) {
    setSaving(true);
    try {
      await post("/profile/preferences", { showAnnouncements });
      preferences.refresh();
      toast.success("Preference saved");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not save preference.");
    } finally {
      setSaving(false);
    }
  }
  return (
    <>
      <p className="eyebrow">Make yourself at home</p>
      <h1 className="page-title">Your profile</h1>
      <p className="page-subtitle">Your details, preferences, and workspace.</p>
      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <BuyerPersonalDetails />
        <div className="space-y-6">
          <section className="surface p-6">
            <h2 className="text-2xl">Notification preferences</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Choose whether to receive new MIRAI announcements in your inbox. You’ll still receive
              updates about your purchases, payments and documents.
            </p>
            {preferences.loading && (
              <p className="mt-4 text-sm" role="status">
                Loading preferences…
              </p>
            )}
            {preferences.error && (
              <div role="alert" className="mt-4 text-sm">
                <p>{preferences.error}</p>
                <Button className="mt-2" variant="outline" onClick={preferences.refresh}>
                  Try again
                </Button>
              </div>
            )}
            {preferences.data && (
              <div className="mt-5 flex items-center justify-between gap-4">
                <Label htmlFor="announcements">In-app announcements</Label>
                <Switch
                  id="announcements"
                  checked={preferences.data.showAnnouncements}
                  disabled={saving || preferences.loading}
                  onCheckedChange={(checked) => void save(checked)}
                />
              </div>
            )}
          </section>
          <section className="surface p-6">
            <h2 className="text-2xl">Session & security</h2>
            <p className="mt-3 text-sm">
              This browser <span className="ml-2 text-xs text-success">Signed in</span>
            </p>
            <p className="mt-4 text-xs leading-relaxed text-muted-foreground">
              Manage your password using the reset link sent to your verified email.
            </p>
            <Link href="/forgot-password" className="mt-4 inline-block text-xs text-primary-bright">
              Reset password
            </Link>
          </section>
        </div>
      </div>
    </>
  );
}
