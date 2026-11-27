"use client";
import Link from "next/link";
import { ArrowRight, MapPinned, Mail, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PropertyImage } from "@/components/mirai/PropertyImage";
import { propertyNaira as naira } from "@/lib/property-api";
import { usePropertyResource, type LivePlot, type Page } from "@/lib/property-api";
import { SectionTitle } from "@/components/mirai/primitives";
import { COMPANY } from "@/lib/company";
export function FeaturedPlots() {
  const resource = usePropertyResource<Page<LivePlot>>("/plots/featured", false);
  const plots =
    resource.data?.items.filter((p) => p.availability === "Available").slice(0, 3) || [];
  const empty = !resource.loading && !resource.error && !plots.length;
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-6">
        <SectionTitle
          eyebrow="Catalogue"
          title={plots.length ? "Plots open now" : "Land listings"}
        />
        {!!plots.length && (
          <Button variant="outline" asChild>
            <Link href="/plots">
              Explore all plots <ArrowRight size={17} aria-hidden="true" />
            </Link>
          </Button>
        )}
      </div>
      {resource.loading && (
        <div
          role="status"
          aria-label="Loading land listings"
          className="mt-8 h-48 animate-pulse rounded-2xl bg-slate-100"
        />
      )}
      {resource.error && (
        <div className="mt-8 rounded-2xl border p-6 sm:p-8" role="alert">
          <h3 className="text-lg font-semibold">We couldn’t load the listings</h3>
          <p className="mt-2 text-sm text-muted-foreground">
            Please try again to see the latest available plots.
          </p>
          <Button className="mt-5" variant="outline" onClick={resource.refresh}>
            <RefreshCw size={16} aria-hidden="true" /> Try again
          </Button>
        </div>
      )}
      {empty && (
        <div className="mt-8 grid overflow-hidden rounded-2xl border border-[#00101A]/10 bg-[#00101A] text-white md:grid-cols-[1fr_auto]">
          <div className="p-7 sm:p-10">
            <span className="mb-5 flex size-12 items-center justify-center rounded-xl border border-[#DF9F53]/30 bg-[#DF9F53]/10 text-[#DF9F53]">
              <MapPinned size={23} aria-hidden="true" />
            </span>
            <h3 className="text-2xl font-semibold tracking-tight sm:text-3xl">
              No plots available right now
            </h3>
            <p className="mt-3 max-w-xl text-sm leading-7 text-white/70">
              There are no plots currently available in the catalogue. Contact MIRAI for listing
              updates, or find out how the buying process works.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Button asChild className="border-0 bg-[#DF9F53] text-[#00101A] hover:bg-[#edb572]">
                <a
                  href={`mailto:${COMPANY.supportEmail}?subject=${encodeURIComponent("Land listing enquiry")}`}
                >
                  <Mail size={16} aria-hidden="true" /> Contact MIRAI
                </a>
              </Button>
              <Button
                asChild
                variant="outline"
                className="border-white/25 bg-transparent text-white hover:border-white/50 hover:bg-white/10"
              >
                <Link href="/how-it-works">
                  How it works <ArrowRight size={16} aria-hidden="true" />
                </Link>
              </Button>
            </div>
          </div>
          <div
            className="hidden w-44 items-center justify-center border-l border-white/10 bg-white/[0.02] lg:flex"
            aria-hidden="true"
          >
            <MapPinned size={80} strokeWidth={0.8} className="text-[#DF9F53]/30" />
          </div>
        </div>
      )}
      {!!plots.length && (
        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {plots.map((p) => {
            const photo = p.assets.find((a) => a.kind === "PHOTO");
            return (
              <article key={p.id} className="surface overflow-hidden">
                {photo && (
                  <PropertyImage
                    id={photo.id}
                    alt={p.title}
                    className="aspect-[16/10] w-full object-cover"
                  />
                )}
                <div className="p-6">
                  <p className="font-mono text-sm text-amber-800">{p.code}</p>
                  <h3 className="mt-3 text-xl">{p.title}</h3>
                  <p className="mt-2 text-sm text-slate-700">
                    {p.location}, {p.state} · {p.size} sqm
                  </p>
                  <p className="mt-4 text-xl font-semibold">{naira(Number(p.price))}</p>
                  <Button className="mt-5 w-full" variant="outline" asChild>
                    <Link href={`/plots/${p.code}`}>View plot</Link>
                  </Button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </>
  );
}
