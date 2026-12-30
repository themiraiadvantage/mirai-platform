"use client";
import { Button } from "@/components/ui/button";
import { Field } from "./admin-ui";
import { PASS_VERDICTS, type PassFinding, type PassVerdict } from "@/lib/mirai-pass";

export type MiraiPassDraft = {
  version?: number;
  reportNo: string;
  reportDate: string;
  surveyor: string;
  size: string;
  coordinate: string;
  summary: string;
  suitability: { use: string; verdict: "Good" | "Watch"; why: string }[];
  findings: PassFinding[];
  beforePayment: string[];
  disclaimer: string;
  published: boolean;
};

const STANDARD_FINDINGS: { title: string; verdict: PassVerdict }[] = [
  { title: "Satellite boundary", verdict: "Good" },
  { title: "Ground elevation", verdict: "Watch" },
  { title: "Terrain variation", verdict: "Watch" },
  { title: "Nearby water", verdict: "Watch" },
  { title: "Road access", verdict: "Good" },
  { title: "Everyday essentials", verdict: "Watch" },
  { title: "Surrounding land use", verdict: "Watch" },
  { title: "Flood risk", verdict: "Moderate" },
  { title: "Soil", verdict: "Good" },
  { title: "Rainfall", verdict: "Information" },
];

export function emptyPass(): MiraiPassDraft {
  return {
    reportNo: "",
    reportDate: "",
    surveyor: "",
    size: "",
    coordinate: "",
    summary: "",
    suitability: [
      { use: "Residential", verdict: "Good", why: "" },
      { use: "Commercial", verdict: "Watch", why: "" },
      { use: "Agricultural", verdict: "Good", why: "" },
    ],
    findings: [],
    beforePayment: [],
    disclaimer:
      "Indicative remote assessment from the supplied survey and area-level public data. Not a substitute for a licensed survey, soil test, legal title check or site inspection.",
    published: false,
  };
}

export function MiraiPassFields({
  pass,
  change,
}: {
  pass: MiraiPassDraft;
  change: (patch: Partial<MiraiPassDraft>) => void;
}) {
  const findings = pass.findings;
  const editFinding = (id: string, patch: Partial<PassFinding>) =>
    change({ findings: findings.map((item) => (item.id === id ? { ...item, ...patch } : item)) });

  return (
    <div className="space-y-6">
      <p className="text-sm text-muted-foreground">
        This is the MIRAI PASS land-intelligence report buyers read on the plot page. Add the
        summary, suitability table, numbered findings and disclaimer. You
        can save a draft at any time; publishing requires the report details, a summary and at
        least one finding.
      </p>

      <section className="space-y-4 rounded-xl border p-5">
        <h3 className="text-lg font-semibold">Report details</h3>
        <div className="admin-form-grid">
          <Field label="Report number" required>
            <input
              maxLength={60}
              value={pass.reportNo}
              onChange={(e) => change({ reportNo: e.target.value })}
              placeholder="MIRAI-OG-2026-001"
            />
          </Field>
          <Field label="Report date" required>
            <input
              maxLength={60}
              value={pass.reportDate}
              onChange={(e) => change({ reportDate: e.target.value })}
              placeholder="27 November 2026"
            />
          </Field>
          <Field label="Surveyor" required>
            <input
              maxLength={160}
              value={pass.surveyor}
              onChange={(e) => change({ surveyor: e.target.value })}
            />
          </Field>
          <Field label="Size (as stated on the report)" required>
            <input
              maxLength={200}
              value={pass.size}
              onChange={(e) => change({ size: e.target.value })}
              placeholder="20.22 ha (49.98 acres)"
            />
          </Field>
        </div>
        <Field label="Reference coordinate" required>
          <input
            maxLength={300}
            value={pass.coordinate}
            onChange={(e) => change({ coordinate: e.target.value })}
            placeholder="6.94380° N, 3.47570° E"
          />
        </Field>
        <Field label="Overall summary" required>
          <textarea
            rows={4}
            maxLength={4000}
            value={pass.summary}
            onChange={(e) => change({ summary: e.target.value })}
          />
        </Field>
      </section>

      <section className="space-y-4 rounded-xl border p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-lg font-semibold">Suitability at a glance</h3>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() =>
              change({ suitability: [...pass.suitability, { use: "", verdict: "Good", why: "" }] })
            }
          >
            Add use
          </Button>
        </div>
        {pass.suitability.map((row, index) => (
          <div key={index} className="admin-form-grid rounded-xl border p-4">
            <Field label="Intended use">
              <input
                maxLength={120}
                value={row.use}
                onChange={(e) =>
                  change({
                    suitability: pass.suitability.map((item, i) =>
                      i === index ? { ...item, use: e.target.value } : item,
                    ),
                  })
                }
              />
            </Field>
            <Field label="Verdict">
              <select
                value={row.verdict}
                onChange={(e) =>
                  change({
                    suitability: pass.suitability.map((item, i) =>
                      i === index ? { ...item, verdict: e.target.value as "Good" | "Watch" } : item,
                    ),
                  })
                }
              >
                <option value="Good">Good</option>
                <option value="Watch">Watch</option>
              </select>
            </Field>
            <Field label="Why">
              <input
                maxLength={1000}
                value={row.why}
                onChange={(e) =>
                  change({
                    suitability: pass.suitability.map((item, i) =>
                      i === index ? { ...item, why: e.target.value } : item,
                    ),
                  })
                }
              />
            </Field>
            <div className="flex items-end">
              <Button
                type="button"
                variant="outline"
                size="sm"
                aria-label={`Remove ${row.use || "use"}`}
                onClick={() =>
                  change({ suitability: pass.suitability.filter((_, i) => i !== index) })
                }
              >
                Remove
              </Button>
            </div>
          </div>
        ))}
      </section>

      <section className="space-y-4 rounded-xl border p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-lg font-semibold">Findings</h3>
          <div className="flex flex-wrap gap-2">
            {!findings.length && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  change({
                    findings: STANDARD_FINDINGS.map((item) => ({
                      id: crypto.randomUUID(),
                      title: item.title,
                      verdict: item.verdict,
                      finding: "",
                      meaning: "",
                      next: "",
                    })),
                  })
                }
              >
                Add the ten standard findings
              </Button>
            )}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                change({
                  findings: [
                    ...findings,
                    {
                      id: crypto.randomUUID(),
                      title: "",
                      verdict: "Watch",
                      finding: "",
                      meaning: "",
                      next: "",
                    },
                  ],
                })
              }
            >
              Add finding
            </Button>
          </div>
        </div>
        {!findings.length && (
          <p className="text-sm text-muted-foreground">
            No findings recorded yet. Add the standard set or create your own.
          </p>
        )}
        {findings.map((finding, index) => (
          <div key={finding.id} className="space-y-4 rounded-xl border p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-sm font-semibold text-gold">{index + 1}.</span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                aria-label={`Remove finding ${index + 1}`}
                onClick={() =>
                  change({ findings: findings.filter((item) => item.id !== finding.id) })
                }
              >
                Remove finding
              </Button>
            </div>
            <div className="admin-form-grid">
              <Field label="Title" required>
                <input
                  maxLength={160}
                  value={finding.title}
                  onChange={(e) => editFinding(finding.id, { title: e.target.value })}
                />
              </Field>
              <Field label="Verdict">
                <select
                  value={finding.verdict}
                  onChange={(e) =>
                    editFinding(finding.id, { verdict: e.target.value as PassVerdict })
                  }
                >
                  {PASS_VERDICTS.map((verdict) => (
                    <option key={verdict}>{verdict}</option>
                  ))}
                </select>
              </Field>
            </div>
            <Field label="Finding" required>
              <textarea
                rows={2}
                maxLength={2000}
                value={finding.finding}
                onChange={(e) => editFinding(finding.id, { finding: e.target.value })}
              />
            </Field>
            <Field label="What it means" required>
              <textarea
                rows={2}
                maxLength={2000}
                value={finding.meaning}
                onChange={(e) => editFinding(finding.id, { meaning: e.target.value })}
              />
            </Field>
            <Field label="Next step (optional)">
              <textarea
                rows={2}
                maxLength={2000}
                value={finding.next}
                onChange={(e) => editFinding(finding.id, { next: e.target.value })}
              />
            </Field>
          </div>
        ))}
      </section>

      <section className="space-y-4 rounded-xl border p-5">
        <h3 className="text-lg font-semibold">Disclaimer</h3>
        <Field label="Disclaimer shown on the pass">
          <textarea
            rows={3}
            maxLength={4000}
            value={pass.disclaimer}
            onChange={(e) => change({ disclaimer: e.target.value })}
          />
        </Field>
      </section>

      <label className="flex items-center gap-3 rounded-xl border p-4">
        <input
          type="checkbox"
          checked={pass.published}
          onChange={(e) => change({ published: e.target.checked })}
        />
        <span>
          Publish this pass
          <small className="block text-muted-foreground">
            Published passes appear on the plot&apos;s public page. Drafts stay hidden.
          </small>
        </span>
      </label>
    </div>
  );
}
