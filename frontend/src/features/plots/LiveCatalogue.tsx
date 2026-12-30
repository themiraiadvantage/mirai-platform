"use client";
import Link from "next/link";
import { useState } from "react";
import { PublicLayout } from "@/components/mirai/SiteChrome";
import { Button } from "@/components/ui/button";
import { usePropertySearch, propertyNaira as naira } from "@/lib/property-api";
import {
  assetUrl,
  mapPlot,
  openPrivateAsset,
  usePropertyResource,
  type LivePlot,
  type Page,
} from "@/lib/property-api";
import { MapView } from "@/components/mirai/MapView";
import { PropertyImage } from "@/components/mirai/PropertyImage";
import { DroneVideoPlayer } from "@/components/mirai/DroneVideoPlayer";
import { droneVideoSource } from "@/lib/drone-footage";
import { toast } from "sonner";
import { AnnualAccessGate } from "./AnnualAccess";
import { downloadDocument } from "@/lib/document-api";
import { SavePlotButton } from "@/components/mirai/SavedPlots";
import { COMPANY } from "@/lib/company";

export function LiveCatalogue({ workspace = false }: { workspace?: boolean }) {
  const content = (
    <AnnualAccessGate>
      <CatalogueContent workspace={workspace} />
    </AnnualAccessGate>
  );
  return workspace ? content : <PublicLayout>{content}</PublicLayout>;
}
function CatalogueContent({ workspace = false }: { workspace?: boolean }) {
  const [q, setQ] = useState("");
  const search = usePropertySearch(q);
  const [cursor, setCursor] = useState("");
  const resource = usePropertyResource<Page<LivePlot>>(
    `/plots?${new URLSearchParams({ ...(search ? { q: search } : {}), ...(cursor ? { cursor } : {}) })}`,
    true,
  );
  const base = workspace ? "/dashboard/explore" : "/plots";
  const content = (
    <section className={`mx-auto max-w-7xl ${workspace ? "" : "px-5 py-14"}`}>
      <p className="eyebrow">Find your next chapter</p>
      <h1 className="page-title">Explore plots</h1>
      <p className="page-subtitle">
        View available land, supporting documents and ownership options.
      </p>
      <div className="mt-7 flex flex-wrap gap-3">
        <input
          className="min-w-64 flex-1 rounded-xl border bg-white p-3"
          aria-label="Search plots"
          placeholder="Search plot code, location or title…"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setCursor("");
          }}
        />
        <Button variant="outline" onClick={resource.refresh}>
          Refresh
        </Button>
      </div>
      {resource.error && (
        <p role="alert" className="surface mt-6 p-6">
          {resource.error}
        </p>
      )}
      {resource.loading && (
        <p className="mt-6" role="status">
          Loading published plots…
        </p>
      )}
      <div className="mt-8 grid gap-6 md:grid-cols-2 xl:grid-cols-3">
        {resource.data?.items.map((p) => {
          const photo = p.assets.find((a) => a.kind === "PHOTO");
          return (
            <article key={p.id} className="surface relative overflow-hidden">
              <SavePlotButton
                plotId={p.id}
                code={p.code}
                iconOnly
                className="absolute right-3 top-3 z-10 rounded-full bg-white shadow-sm"
              />
              {photo && (
                <Link href={`${base}/${p.code}`}>
                  <img
                    src={assetUrl(photo.id)}
                    alt={p.title}
                    className="aspect-[16/10] w-full object-cover"
                    loading="lazy"
                  />
                </Link>
              )}
              <div className="p-6">
                <div className="flex flex-wrap justify-between gap-3 text-sm">
                  <span className="font-mono text-amber-800">{p.code}</span>
                  <span>{p.availability}</span>
                </div>
                <h2 className="mt-3 text-2xl">{p.title}</h2>
                <p className="mt-2 text-slate-700">
                  {p.location}, {p.state} · {p.size} sqm
                </p>
                <p className="mt-4 text-2xl font-semibold">{naira(Number(p.price))}</p>
                <p className="mt-2 text-sm text-slate-700">
                  Verification: {p.verification.replaceAll("_", " ")}
                </p>
                {p.coEnabled &&
                  p.size >= 500 &&
                  p.verification === "verified" &&
                  p.availability === "Available" && (
                    <p className="mt-2 text-sm font-medium text-amber-800">
                      Fractional Ownership enabled · 50% each
                    </p>
                  )}
                <Button className="mt-6 w-full" variant="outline" asChild>
                  <Link href={`${base}/${p.code}`}>View plot details</Link>
                </Button>
              </div>
            </article>
          );
        })}
      </div>
      {!resource.loading && !resource.error && !resource.data?.items.length && (
        <div className="surface mt-8 p-9">
          <h2 className="text-2xl">
            {q ? "No plots match your search" : "New plots are on the way"}
          </h2>
          <p className="mt-3 text-slate-700">
            {q
              ? "Try another plot code or location."
              : "Published listings will appear here when they are ready."}
          </p>
        </div>
      )}
      <div className="mt-7 flex gap-3">
        {cursor && (
          <Button variant="outline" onClick={() => setCursor("")}>
            First page
          </Button>
        )}
        {resource.data?.nextCursor && (
          <Button variant="outline" onClick={() => setCursor(resource.data!.nextCursor!)}>
            More plots
          </Button>
        )}
      </div>
    </section>
  );
  return content;
}
const VERDICT_STYLES: Record<string, string> = {
  Good: "bg-emerald-50 text-emerald-800 border-emerald-200",
  Watch: "bg-amber-50 text-amber-800 border-amber-200",
  Moderate: "bg-orange-50 text-orange-800 border-orange-200",
  Information: "bg-slate-50 text-slate-700 border-slate-200",
};
function VerdictChip({ verdict }: { verdict: string }) {
  return (
    <span
      className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-medium ${
        VERDICT_STYLES[verdict] ?? VERDICT_STYLES.Information
      }`}
    >
      {verdict}
    </span>
  );
}
export function LivePlotDetail(props: { code: string; workspace?: boolean; admin?: boolean }) {
  const content = props.admin ? (
    <PlotDetailContent {...props} />
  ) : (
    <AnnualAccessGate>
      <PlotDetailContent {...props} />
    </AnnualAccessGate>
  );
  return props.workspace || props.admin ? content : <PublicLayout>{content}</PublicLayout>;
}
function PlotDetailContent({
  code,
  workspace = false,
  admin = false,
}: {
  code: string;
  workspace?: boolean;
  admin?: boolean;
}) {
  const resource = usePropertyResource<LivePlot>(
    `${admin ? "/admin" : ""}/plots/${encodeURIComponent(code)}`,
    true,
  );
  const p = resource.data;
  const pass = p?.pass ?? null;
  const [photoId, setPhotoId] = useState("");
  const base = admin ? "/admin/plots" : workspace ? "/dashboard/explore" : "/plots";
  const photo =
    p?.assets.find((a) => a.id === photoId && a.kind === "PHOTO") ||
    p?.assets.find((a) => a.kind === "PHOTO");
  const content = (
    <section className={`mx-auto max-w-6xl ${workspace || admin ? "" : "px-5 py-14"}`}>
      <Link className="text-sm font-medium" href={base}>
        ← Back to plots
      </Link>
      {resource.error && (
        <div role="alert" className="surface mt-6 p-6">
          {resource.error}
          <Button className="ml-4" variant="outline" onClick={resource.refresh}>
            Try again
          </Button>
        </div>
      )}
      {resource.loading && (
        <p role="status" className="mt-6">
          Loading plot details…
        </p>
      )}
      {p && (
        <>
          <p className="eyebrow mt-7">
            {p.code} · {p.verification.replaceAll("_", " ")}
          </p>
          <h1 className="page-title">{p.title}</h1>
          <p className="page-subtitle">
            {p.location}, {p.lga}, {p.state} · {p.size} sqm
          </p>
          <div className="mt-8 grid items-start gap-7 lg:grid-cols-[1.4fr_1fr]">
            <div>
              {photo && (
                <PropertyImage
                  id={photo.id}
                  admin={admin}
                  alt={p.title}
                  className="aspect-[16/10] w-full rounded-2xl object-cover"
                />
              )}
              <div className="mt-3 flex gap-3 overflow-auto">
                {p.assets
                  .filter((a) => a.kind === "PHOTO")
                  .map((a) => (
                    <button
                      className="shrink-0 rounded-lg border px-3 py-2 text-sm"
                      key={a.id}
                      onClick={() => setPhotoId(a.id)}
                    >
                      {a.name}
                    </button>
                  ))}
              </div>
              <article className="surface mt-6 p-6">
                <h2 className="text-2xl">About this plot</h2>
                <p className="mt-4 whitespace-pre-wrap leading-7 text-slate-700">{p.description}</p>
                <p className="mt-5 text-sm">Site assessment: {p.details.siteStatus}</p>
                <p className="mt-2 text-sm">
                  Coordinates: {p.details.latitude}, {p.details.longitude}
                </p>
              </article>
              {!!p.details.droneFootage?.some((video) => droneVideoSource(video.url)) && (
                <article className="surface mt-6 p-6">
                  <h2 className="text-2xl">Drone footage</h2>
                  <p className="mt-2 text-sm text-slate-600">
                    A closer look at the plot and its surroundings, from above.
                  </p>
                  <div className="mt-5 space-y-6">
                    {p.details.droneFootage
                      .filter((video) => droneVideoSource(video.url))
                      .map((video, index) => (
                        <DroneVideoPlayer key={`${index}-${video.url}`} footage={video} />
                      ))}
                  </div>
                </article>
              )}
              <article className="surface mt-6 overflow-hidden p-6">
                <h2 className="text-2xl">Map and boundaries</h2>
                <div className="mt-5 h-80 overflow-hidden rounded-xl border">
                  <MapView plots={[mapPlot(p)]} focus={p.code} />
                </div>
                <p className="mt-3 text-sm text-slate-600">
                  Boundary drawn from the listing’s surveyed beacon coordinates.
                </p>
              </article>
              {!!p.details.checks?.length && (
                <article className="surface mt-6 p-6">
                  <h2 className="text-2xl">Site findings</h2>
                  <div className="mt-5 space-y-5">
                    {p.details.checks.map((c) => (
                      <section key={c.key} className="rounded-xl border p-4">
                        <h3 className="font-semibold">{c.label}</h3>
                        <p className="mt-2 text-sm font-medium">
                          {c.result === "ok"
                            ? "No material issue found in available checks"
                            : c.result === "further"
                              ? "Further checking needed"
                              : "Not enough evidence"}
                        </p>
                        <p className="mt-3 text-sm text-slate-700">
                          Source: {c.source || "Not recorded"}
                        </p>
                        <p className="mt-1 text-sm text-slate-700">
                          {c.reviewer || "Reviewer not recorded"} · {c.date || "Date not recorded"}
                        </p>
                        {c.notes && (
                          <p className="mt-3 whitespace-pre-wrap text-sm text-slate-700">
                            {c.notes}
                          </p>
                        )}
                      </section>
                    ))}
                  </div>
                </article>
              )}
              {pass && (
                <article className="surface mt-6 p-6">
                  <div className="flex flex-wrap items-baseline justify-between gap-3">
                    <h2 className="text-2xl">MIRAI PASS – LAND INTELLIGENCE</h2>
                    <span className="text-sm text-slate-600">
                      Report {pass.reportNo} · {pass.reportDate}
                    </span>
                  </div>
                  <p className="mt-2 text-sm leading-6 text-slate-600">
                    Land intelligence for this plot, prepared by {pass.surveyor}.
                  </p>
                  <dl className="mt-5 grid gap-4 sm:grid-cols-3">
                    {[
                      ["Size", pass.size],
                      ["Reference coordinate", pass.coordinate],
                      ["Surveyor", pass.surveyor],
                    ].map(([label, value]) => (
                      <div key={label}>
                        <dt className="text-sm text-slate-600">{label}</dt>
                        <dd className="mt-1 font-medium">{value}</dd>
                      </div>
                    ))}
                  </dl>
                  {pass.summary && (
                    <p className="mt-5 whitespace-pre-wrap leading-7 text-slate-700">
                      {pass.summary}
                    </p>
                  )}
                  {!!pass.suitability.length && (
                    <div className="mt-6">
                      <h3 className="font-semibold">Suitability at a glance</h3>
                      <div className="mt-3 overflow-x-auto rounded-xl border">
                        <table className="w-full text-left text-sm">
                          <thead className="bg-slate-50">
                            <tr>
                              <th className="p-3 font-medium">Use</th>
                              <th className="p-3 font-medium">Verdict</th>
                              <th className="p-3 font-medium">Why</th>
                            </tr>
                          </thead>
                          <tbody>
                            {pass.suitability.map((row, index) => (
                              <tr key={`${row.use}-${index}`} className="border-t">
                                <td className="p-3">{row.use}</td>
                                <td className="p-3">
                                  <VerdictChip verdict={row.verdict} />
                                </td>
                                <td className="p-3 text-slate-700">{row.why}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                  {!!pass.findings.length && (
                    <div className="mt-6">
                      <h3 className="font-semibold">Findings</h3>
                      <div className="mt-3 space-y-5">
                        {pass.findings.map((finding) => (
                          <section key={finding.id} className="rounded-xl border p-4">
                            <div className="flex flex-wrap items-center justify-between gap-3">
                              <h4 className="font-semibold">{finding.title}</h4>
                              <VerdictChip verdict={finding.verdict} />
                            </div>
                            {finding.finding && (
                              <p className="mt-3 whitespace-pre-wrap text-sm text-slate-700">
                                {finding.finding}
                              </p>
                            )}
                            {finding.meaning && (
                              <p className="mt-2 whitespace-pre-wrap text-sm text-slate-700">
                                <span className="font-medium text-slate-900">What it means: </span>
                                {finding.meaning}
                              </p>
                            )}
                            {finding.next && (
                              <p className="mt-2 whitespace-pre-wrap text-sm text-slate-700">
                                <span className="font-medium text-slate-900">
                                  What to do next:{" "}
                                </span>
                                {finding.next}
                              </p>
                            )}
                          </section>
                        ))}
                      </div>
                    </div>
                  )}
                  {pass.disclaimer && (
                    <p className="mt-6 rounded-xl bg-slate-50 p-4 text-sm leading-6 text-slate-600">
                      {pass.disclaimer}
                    </p>
                  )}
                </article>
              )}
              <article id="listing-documents" className="surface mt-6 scroll-mt-24 p-6">
                <h2 className="text-2xl">Listing documents</h2>
                <p className="mt-3 text-slate-700">{p.details.docSummary}</p>
                <div className="mt-4 space-y-3">
                  {p.assets
                    .filter((a) => a.kind === "LISTING_DOCUMENT" || a.kind === "BROCHURE")
                    .map((a) =>
                      admin ? (
                        <button
                          key={a.id}
                          className="block w-full rounded-xl border p-4 text-left font-medium"
                          onClick={() =>
                            void openPrivateAsset(a.id, true).catch((e) => toast.error(e.message))
                          }
                        >
                          {a.kind === "BROCHURE" ? "Land brochure · " : ""}
                          {a.name} ↗
                        </button>
                      ) : (
                        <button
                          key={a.id}
                          className="block w-full rounded-xl border p-4 text-left font-medium"
                          onClick={() =>
                            void downloadDocument(`/plots/documents/${a.id}`, a.name).catch((e) =>
                              toast.error(e.message),
                            )
                          }
                        >
                          {a.kind === "BROCHURE" ? "Land brochure · " : ""}
                          {a.name} ↗
                        </button>
                      ),
                    )}
                </div>
              </article>
            </div>
            <aside className="surface p-7">
              <p className="text-sm text-slate-600">Land price</p>
              <p className="mt-2 text-3xl font-semibold">{naira(Number(p.price))}</p>
              <p className="mt-3 font-medium">{p.availability}</p>
              <dl className="mt-5 divide-y">
                {[
                  ["Legal fee", p.legalFee],
                  ["Survey fee", p.surveyFee],
                  ["Documentation", p.documentationFee],
                ].map(([label, amount]) => (
                  <div key={String(label)} className="flex justify-between gap-4 py-3">
                    <dt>{label}</dt>
                    <dd>{naira(Number(amount))}</dd>
                  </div>
                ))}
                  <div className="flex justify-between gap-4 py-3">
                    <dt>Transaction markup (18%)</dt>
                    <dd>{naira((Number(p.price) + Number(p.legalFee) + Number(p.surveyFee) + Number(p.documentationFee)) * 0.18)}</dd>
                  </div>
                  <div className="flex justify-between gap-4 border-t py-3 font-semibold">
                    <dt>Total land transaction</dt>
                    <dd>{naira((Number(p.price) + Number(p.legalFee) + Number(p.surveyFee) + Number(p.documentationFee)) * 1.18)}</dd>
                  </div>
              </dl>
              {!admin && <SavePlotButton plotId={p.id} code={p.code} className="mt-5 w-full" />}
              {!admin && (
                <p className="mt-5 border-t pt-5 text-sm leading-6 text-slate-600">
                  Your annual pass covers access to this listing. Contact MIRAI to discuss buying
                  this plot and agree a purchase schedule.
                </p>
              )}
              {!admin && (
                <Button asChild className="mt-4 w-full">
                  <a
                    href={`mailto:${COMPANY.supportEmail}?subject=${encodeURIComponent("Plot enquiry " + p.code)}`}
                  >
                    Ask about this plot
                  </a>
                </Button>
              )}
              {p.coEnabled &&
                p.size >= 500 &&
                p.verification === "verified" &&
                p.availability === "Available" && (
                  <div className="mt-6 rounded-xl bg-amber-50 p-5">
                    <h2 className="text-lg font-semibold">Buy with a partner</h2>
                    <p className="mt-2 text-sm leading-6">
                      Equal shares, with a land contribution of {naira(Number(p.price) / 2)} each
                      plus half the listed legal, survey and documentation fees.
                    </p>
                    <Button className="mt-4 w-full" asChild>
                      <Link
                        href={`${workspace ? "/dashboard/co-own/start" : "/co-own"}?plot=${p.code}`}
                      >
                        Explore Fractional Ownership
                      </Link>
                    </Button>
                  </div>
                )}
              {admin && (
                <Button className="mt-5 w-full" asChild>
                  <Link href={`/admin/plots/${p.code}`}>Edit listing</Link>
                </Button>
              )}
              <p className="mt-5 text-sm leading-6 text-slate-600">
                Review the listing documents and contact MIRAI with any questions before proceeding.
              </p>
            </aside>
          </div>
        </>
      )}
    </section>
  );
  return content;
}
