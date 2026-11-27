"use client";
import type { LivePlot } from "@/lib/property-api";
import { PlotBoundaryMap } from "./PlotBoundaryMap";
import { SiteAssessmentFields } from "./SiteAssessmentFields";

export function PlotEvidenceEditor({
  plot,
  change,
  site = false,
}: {
  plot: LivePlot;
  change: (patch: Partial<LivePlot>) => void;
  site?: boolean;
}) {
  if (site) {
    return (
      <SiteAssessmentFields
        assessment={plot.details}
        change={(patch) => change({ details: { ...plot.details, ...patch } })}
      />
    );
  }
  return <PlotBoundaryMap plot={plot} change={change} />;
}
