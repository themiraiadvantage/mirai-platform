"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { usePropertyResource } from "@/lib/property-api";
import { Modal, PageHead, Panel } from "./admin-ui";
import { AdminPurchase } from "./AdminPurchase";
import { AdminStartPurchase } from "./AdminStartPurchase";

type Row = { id: string; plot: { code: string; title: string }; buyer: { name: string; email: string }; purchaseId: string | null };
export function AdminPurchases() {
  const [cursors, setCursors] = useState<string[]>([]);
  const cursor = cursors.at(-1);
  const rows = usePropertyResource<{ items: Row[]; nextCursor: string | null }>(
    "/admin/purchases" + (cursor ? "?cursor=" + encodeURIComponent(cursor) : ""),
  );
  const reminders = usePropertyResource<{ purchaseId: string; recordId: string; code: string; title: string }[]>("/admin/land-progress/reminders");
  const [selected, setSelected] = useState<{ id: string } | null>(null);
  return <>
    <PageHead title="Land purchases" description="Manage payment schedules and land progress." action={
      <AdminStartPurchase created={(row) => { setSelected(row); rows.refresh(); }} />
    } />
    {!!reminders.data?.length && <Panel title="Progress reminders" description="These purchases have no photo or drone update in the last seven days.">
      <ul className="divide-y px-5">{reminders.data.map((r) => <li key={r.purchaseId} className="flex items-center justify-between gap-3 py-3">
        <span>Upload photos or an update for {r.code} · {r.title}</span>
        <Button variant="outline" onClick={() => {
          setSelected({ id: r.recordId });
        }}>Review</Button>
      </li>)}</ul>
    </Panel>}
    <Panel title="Purchase records">
      {rows.loading && <p className="p-5" role="status">Loading purchases…</p>}
      {rows.error && <p className="p-5" role="alert">{rows.error}</p>}
      {!rows.loading && !rows.data?.items.length && <p className="p-5">No purchases yet.</p>}
      <ul className="divide-y px-5">{rows.data?.items.map((row) => <li key={row.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
        <div><strong>{row.plot.code} · {row.plot.title}</strong><p className="text-sm">{row.buyer.name} · {row.buyer.email}</p></div>
        <Button variant="outline" onClick={() => setSelected(row)}>Manage purchase</Button>
      </li>)}</ul>
      <div className="flex gap-3 p-5">
        <Button variant="outline" disabled={!cursor} onClick={() => setCursors(cursors.slice(0, -1))}>Previous</Button>
        <Button variant="outline" disabled={!rows.data?.nextCursor} onClick={() => setCursors([...cursors, rows.data!.nextCursor!])}>Next</Button>
      </div>
    </Panel>
    {selected && <Modal title="Manage land purchase" description="Payment schedule and progress updates" open onClose={() => { setSelected(null); reminders.refresh(); }}>
      <AdminPurchase reservation={selected} />
    </Modal>}
  </>;
}
