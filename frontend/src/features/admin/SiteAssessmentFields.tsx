"use client";
import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import type { LivePlot } from "@/lib/property-api";
import { Field } from "./admin-ui";

export type SiteAssessment = Pick<LivePlot["details"], "siteStatus" | "checks">;
type SiteCheck = NonNullable<SiteAssessment["checks"]>[number];
export const SITE_STATUSES = [
  "Not yet checked",
  "Desk check complete",
  "Specialist visit recommended",
  "Site visit complete",
  "Information needs updating",
];
const CHECK_TOPICS = [
  "Flooding",
  "Height and slope",
  "Drainage",
  "Soil and ground",
  "Road access",
  "Land-use limits",
  "Surroundings",
  "Climate",
  "Site visits",
];
function newCheck(label: string): SiteCheck {
  return {
    key: crypto.randomUUID(),
    label,
    result: "nodata",
    source: "",
    date: "",
    reviewer: "",
    notes: "",
  };
}

export function SiteAssessmentFields({
  assessment,
  change,
}: {
  assessment: SiteAssessment;
  change: (patch: Partial<SiteAssessment>) => void;
}) {
  const statusOptions = useId();
  const [topic, setTopic] = useState("");
  const [customTopic, setCustomTopic] = useState("");
  const checks = assessment.checks ?? [];
  const availableTopics = CHECK_TOPICS.filter(
    (label) => !checks.some((check) => check.label === label),
  );
  const newTopic = topic === "custom" ? customTopic.trim() : topic;

  return (
    <div className="space-y-5">
      <p className="text-sm text-muted-foreground">
        Findings, sources, reviewer names and notes appear on the published plot. Record only
        information intended for buyers.
      </p>
      <Field label="Site assessment status">
        <input
          list={statusOptions}
          maxLength={200}
          required
          value={assessment.siteStatus}
          onChange={(e) => change({ siteStatus: e.target.value })}
          placeholder="Choose a status or write your own"
        />
      </Field>
      <datalist id={statusOptions}>
        {SITE_STATUSES.map((status) => (
          <option key={status} value={status} />
        ))}
      </datalist>
      {!checks.length && (
        <Button
          type="button"
          variant="outline"
          onClick={() => change({ checks: CHECK_TOPICS.map(newCheck) })}
        >
          Set up site assessment checks
        </Button>
      )}
      {checks.map((check) => {
        const edit = (patch: Partial<SiteCheck>) =>
          change({
            checks: checks.map((item) => (item.key === check.key ? { ...item, ...patch } : item)),
          });
        return (
          <section key={check.key} className="space-y-4 rounded-xl border p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-lg font-semibold">{check.label}</h3>
              <Button
                type="button"
                variant="outline"
                size="sm"
                aria-label={`Remove ${check.label} check`}
                onClick={() => change({ checks: checks.filter((item) => item.key !== check.key) })}
              >
                Remove check
              </Button>
            </div>
            <div className="admin-form-grid">
              <Field label="Finding">
                <select
                  value={check.result}
                  onChange={(e) => edit({ result: e.target.value as SiteCheck["result"] })}
                >
                  <option value="nodata">Not enough evidence</option>
                  <option value="further">Further checking needed</option>
                  <option value="ok">No material issue found in available checks</option>
                </select>
              </Field>
              <Field label="Source / evidence reference">
                <input
                  maxLength={1000}
                  value={check.source}
                  onChange={(e) => edit({ source: e.target.value })}
                />
              </Field>
              <Field label="Reviewer">
                <input
                  maxLength={160}
                  value={check.reviewer}
                  onChange={(e) => edit({ reviewer: e.target.value })}
                />
              </Field>
              <Field label="Assessment date">
                <input
                  type="date"
                  value={check.date}
                  onChange={(e) => edit({ date: e.target.value })}
                />
              </Field>
            </div>
            <Field label="Finding notes">
              <textarea
                rows={3}
                maxLength={2000}
                value={check.notes}
                onChange={(e) => edit({ notes: e.target.value })}
              />
            </Field>
          </section>
        );
      })}
      {checks.length < 30 && (
        <div className="space-y-3 rounded-xl border p-5">
          <Field label="Check topic">
            <select value={topic} onChange={(e) => setTopic(e.target.value)}>
              <option value="">Choose a topic</option>
              {availableTopics.map((label) => (
                <option key={label}>{label}</option>
              ))}
              <option value="custom">Custom topic</option>
            </select>
          </Field>
          {topic === "custom" && (
            <Field label="Custom topic name">
              <input
                maxLength={100}
                value={customTopic}
                onChange={(e) => setCustomTopic(e.target.value)}
              />
            </Field>
          )}
          <Button
            type="button"
            variant="outline"
            disabled={!newTopic}
            onClick={() => {
              change({ checks: [...checks, newCheck(newTopic)] });
              setTopic("");
              setCustomTopic("");
            }}
          >
            Add check
          </Button>
        </div>
      )}
    </div>
  );
}
