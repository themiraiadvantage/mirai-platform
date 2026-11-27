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
import { SITE_STATUSES, SiteAssessmentFields, type SiteAssessment } from "./SiteAssessmentFields";

type SitePlot = Pick<
  LivePlot,
  "id" | "code" | "title" | "location" | "state" | "publication" | "version"
> &
  SiteAssessment;

function AssessmentEditor({
  plot,
  close,
  saved,
}: {
  plot: SitePlot;
  close: () => void;
  saved: () => void;
}) {
  const [assessment, setAssessment] = useState<SiteAssessment>({
    siteStatus: plot.siteStatus,
    checks: plot.checks,
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return (
    <Modal
      title="Manage site assessment"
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
            await post(`/admin/plots/${plot.id}/site-checks`, {
              version: plot.version,
              siteStatus: assessment.siteStatus,
              checks: assessment.checks ?? [],
            });
            saved();
          } catch (e) {
            setError(e instanceof Error ? e.message : "Could not save the site assessment.");
          } finally {
            setBusy(false);
          }
        }}
      >
        <fieldset disabled={busy}>
          <SiteAssessmentFields
            assessment={assessment}
            change={(patch) => setAssessment((current) => ({ ...current, ...patch }))}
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
            {busy ? "Saving…" : "Save assessment"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export function LiveAdminSiteChecks() {
  const { permissions } = useAdminAccess();
  const [q, setQ] = useState("");
  const search = usePropertySearch(q.trim());
  const [status, setStatus] = useState("");
  const [cursors, setCursors] = useState<string[]>([]);
  const [selected, setSelected] = useState<SitePlot | null>(null);
  const [notice, setNotice] = useState("");
  const params = new URLSearchParams();
  if (search) params.set("q", search);
  if (status) params.set("status", status);
  const cursor = cursors.at(-1);
  if (cursor) params.set("cursor", cursor);
  const resource = usePropertyResource<Page<SitePlot>>(`/admin/plots/site-checks/list?${params}`);
  const page = resource.data;
  return (
    <>
      <PageHead
        title="Site checks"
        description="Review assessments for saved plots, record findings and track follow-up."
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
          aria-label="Assessment status filter"
          value={status}
          onChange={(event) => {
            setStatus(event.target.value);
            setCursors([]);
          }}
        >
          <option value="">All assessment statuses</option>
          {SITE_STATUSES.map((value) => (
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
          Loading site assessments…
        </p>
      )}
      {!resource.loading && page && !page.items.length && (
        <Empty
          title={search || status ? "No plots match these filters" : "No saved plots yet"}
          description={
            search || status
              ? "Try another search or assessment status."
              : "Save a draft plot to start recording its site checks."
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
            const checks = plot.checks ?? [];
            const followUp = checks.filter((check) => check.result === "further").length;
            const missing = checks.filter((check) => check.result === "nodata").length;
            return (
              <Panel key={plot.id}>
                <div className="admin-panel-body">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <span className="text-xs font-semibold text-gold">
                      {plot.code} · {plot.publication}
                    </span>
                    <Badge>{plot.siteStatus}</Badge>
                  </div>
                  <h2 className="mt-4 text-lg font-semibold">{plot.title || "Untitled plot"}</h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {[plot.location, plot.state].filter(Boolean).join(", ")}
                  </p>
                  <p className="my-4 text-sm text-muted-foreground">
                    {checks.length
                      ? `${checks.length} checks · ${followUp} need follow-up · ${missing} lack evidence`
                      : "No site checks recorded yet."}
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
                    Manage assessment
                  </Button>
                </div>
              </Panel>
            );
          })}
        </div>
      )}
      {(cursors.length > 0 || page?.nextCursor) && (
        <nav aria-label="Site checks pagination" className="mt-6 flex justify-center gap-4">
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
        <AssessmentEditor
          plot={selected}
          close={() => {
            setSelected(null);
            resource.refresh();
          }}
          saved={() => {
            setNotice(`Assessment saved for ${selected.code}.`);
            setSelected(null);
            resource.refresh();
          }}
        />
      )}
    </>
  );
}
