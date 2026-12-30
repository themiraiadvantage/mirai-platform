"use client";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  post,
  usePropertyResource,
  usePropertySearch,
  type LivePlot,
  type Page,
} from "@/lib/property-api";
import { Badge, Empty, Modal, PageHead, Panel, SearchBox } from "./admin-ui";
import { useAdminAccess } from "./admin-auth";
import type { MiraiPass } from "@/lib/mirai-pass";
import { MiraiPassFields, emptyPass, type MiraiPassDraft } from "./MiraiPassFields";

type PassPlot = LivePlot & { pass: MiraiPass | null };

const PASS_STATUSES = ["Published", "Draft", "Not started"];

function draftFrom(pass: MiraiPass | null): MiraiPassDraft {
  if (!pass) return emptyPass();
  return {
    version: pass.version,
    reportNo: pass.reportNo,
    reportDate: pass.reportDate,
    surveyor: pass.surveyor,
    size: pass.size,
    coordinate: pass.coordinate,
    summary: pass.summary,
    suitability: pass.suitability ?? [],
    findings: pass.findings ?? [],
    beforePayment: [],
    disclaimer: pass.disclaimer,
    published: pass.published,
  };
}

function PassEditor({
  plot,
  close,
  saved,
}: {
  plot: PassPlot;
  close: () => void;
  saved: () => void;
}) {
  const [draft, setDraft] = useState<MiraiPassDraft>(() => draftFrom(plot.pass));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return (
    <Modal
      title="MIRAI Pass"
      description={`${plot.code} · ${plot.title || plot.location}`}
      open
      wide
      onClose={() => {
        if (!busy) close();
      }}
    >
      <form
        className="admin-form"
        onSubmit={async (event) => {
          event.preventDefault();
          if (busy) return;
          setBusy(true);
          setError("");
          try {
            await post(`/admin/plots/${plot.id}/mirai-pass`, draft);
            saved();
          } catch (e) {
            setError(e instanceof Error ? e.message : "Could not save the MIRAI Pass.");
          } finally {
            setBusy(false);
          }
        }}
      >
        <fieldset disabled={busy}>
          <MiraiPassFields
            pass={draft}
            change={(patch) => setDraft((current) => ({ ...current, ...patch }))}
          />
        </fieldset>
        {error && (
          <p role="alert" className="text-destructive">
            {error}
          </p>
        )}
        <div className="admin-form-actions">
          <Button type="button" variant="outline" disabled={busy} onClick={close}>
            Cancel
          </Button>
          <Button type="submit" disabled={busy}>
            {busy ? "Saving…" : "Save pass"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export function LiveAdminMiraiPass() {
  const { permissions } = useAdminAccess();
  const [q, setQ] = useState("");
  const search = usePropertySearch(q.trim());
  const [status, setStatus] = useState("");
  const [cursors, setCursors] = useState<string[]>([]);
  const [selected, setSelected] = useState<PassPlot | null>(null);
  const [notice, setNotice] = useState("");
  const params = new URLSearchParams();
  if (search) params.set("q", search);
  if (status) params.set("status", status);
  const cursor = cursors.at(-1);
  if (cursor) params.set("cursor", cursor);
  const resource = usePropertyResource<Page<PassPlot>>(`/admin/plots/mirai-pass/list?${params}`);
  const page = resource.data;
  return (
    <>
      <PageHead
        title="MIRAI PASS – Land Intelligence"
        description="Author the report buyers read for each plot: summary, suitability, findings, next steps and disclaimer."
      />
      <div className="admin-toolbar">
        <SearchBox
          value={q}
          onChange={(value) => {
            setQ(value);
            setCursors([]);
          }}
          placeholder="Search plot code, title or location…"
        />
        <select
          aria-label="Pass status filter"
          value={status}
          onChange={(event) => {
            setStatus(event.target.value);
            setCursors([]);
          }}
        >
          <option value="">All pass statuses</option>
          {PASS_STATUSES.map((value) => (
            <option key={value}>{value}</option>
          ))}
        </select>
        <Button variant="outline" onClick={resource.refresh} disabled={resource.loading}>
          Refresh
        </Button>
        {page && <span className="admin-record-count">{page.total} plots</span>}
      </div>
      {notice && (
        <p role="status" className="admin-callout mb-5">
          {notice}
        </p>
      )}
      {resource.error && (
        <p role="alert" className="admin-callout">
          {resource.error}
        </p>
      )}
      {resource.loading && (
        <p role="status" className="p-5">
          Loading MIRAI Passes…
        </p>
      )}
      {!resource.loading && page && !page.items.length && (
        <Empty
          title={search || status ? "No plots match these filters" : "No saved plots yet"}
          description={
            search || status
              ? "Try another search or pass status."
              : "Save a draft plot before authoring its MIRAI Pass."
          }
          action={
            !search && !status && permissions.includes("plots") ? (
              <Button asChild>
                <Link href="/admin/plots/new">Add plot</Link>
              </Button>
            ) : undefined
          }
        />
      )}
      {page && (
        <div className="admin-site-grid">
          {page.items.map((plot) => {
            const pass = plot.pass;
            const passStatus = pass ? (pass.published ? "Published" : "Draft") : "Not started";
            return (
              <Panel key={plot.id}>
                <div className="admin-panel-body">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <span className="text-xs font-semibold text-gold">
                      {plot.code} · {plot.publication}
                    </span>
                    <Badge>{passStatus}</Badge>
                  </div>
                  <h2 className="mt-4 text-lg font-semibold">{plot.title || "Untitled plot"}</h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {[plot.location, plot.state].filter(Boolean).join(", ")}
                  </p>
                  <p className="my-4 text-sm text-muted-foreground">
                    {pass
                      ? `${pass.reportNo || "No report number"} · ${pass.findings?.length ?? 0} findings`
                      : "No MIRAI Pass authored yet."}
                  </p>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={resource.loading}
                    onClick={() => {
                      setNotice("");
                      setSelected(plot);
                    }}
                  >
                    {pass ? "Edit pass" : "Author pass"}
                  </Button>
                </div>
              </Panel>
            );
          })}
        </div>
      )}
      {(cursors.length > 0 || page?.nextCursor) && (
        <nav aria-label="MIRAI Pass pagination" className="mt-6 flex justify-center gap-4">
          <Button
            variant="outline"
            disabled={resource.loading || !cursors.length}
            onClick={() => setCursors((current) => current.slice(0, -1))}
          >
            Previous
          </Button>
          <Button
            variant="outline"
            disabled={resource.loading || !page?.nextCursor}
            onClick={() => {
              if (page?.nextCursor) setCursors([...cursors, page.nextCursor]);
            }}
          >
            Next
          </Button>
        </nav>
      )}
      {selected && (
        <PassEditor
          plot={selected}
          close={() => {
            setSelected(null);
            resource.refresh();
          }}
          saved={() => {
            setNotice(`MIRAI Pass saved for ${selected.code}.`);
            setSelected(null);
            resource.refresh();
          }}
        />
      )}
    </>
  );
}
