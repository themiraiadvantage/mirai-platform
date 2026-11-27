"use client";
import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { CalendarDays, CreditCard, LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useSession } from "@/lib/session";
import { authHref } from "@/lib/navigation";
import { post, propertyNaira as naira, usePropertyResource } from "@/lib/property-api";
import { checkoutUrl } from "@/lib/reservation-api";
import { instalmentDate } from "@/lib/purchase-api";
import type { CatalogueAccess } from "@/lib/catalogue-access";

export function AnnualAccessGate({ children }: { children: ReactNode }) {
  const session = useSession();
  const access = usePropertyResource<CatalogueAccess>(
    "/catalogue-access",
    true,
    !!session && !session.staffRole,
  );
  useEffect(() => {
    if (!session || session.staffRole) return;
    const refresh = () => {
      if (document.visibilityState === "visible") access.refresh();
    };
    window.addEventListener("focus", refresh);
    const timer = setInterval(refresh, 60000);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", refresh);
    };
  }, [session?.id, session?.staffRole, access.refresh]);
  if (session === undefined || (!!session && !session.staffRole && access.loading && !access.data))
    return (
      <p role="status" className="p-8 text-center text-muted-foreground">
        Checking your catalogue access…
      </p>
    );
  if (session?.staffRole)
    return (
      <div className="surface mx-auto my-8 max-w-xl p-8">
        <p>Open the catalogue preview from your admin workspace.</p>
        <Button asChild className="mt-4">
          <Link href="/admin/catalogue">Open admin catalogue</Link>
        </Button>
      </div>
    );
  if (access.data?.active) return <>{children}</>;
  return <AnnualAccessOffer access={access.data} error={access.error} refresh={access.refresh} />;
}

function AnnualAccessOffer({
  access,
  error,
  refresh,
}: {
  access: CatalogueAccess | null;
  error: string;
  refresh: () => void;
}) {
  const session = useSession();
  const [accepted, setAccepted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [checkoutError, setCheckoutError] = useState("");
  async function pay() {
    if (!access || !accepted || busy) return;
    setBusy(true);
    setCheckoutError("");
    try {
      const result = await post<{ active: boolean; authorizationUrl: string | null }>(
        "/catalogue-access/checkout",
        {
          accepted: true,
          termsVersion: access.termsVersion,
        },
      );
      if (result.active) {
        refresh();
        setBusy(false);
      } else if (result.authorizationUrl)
        window.location.assign(checkoutUrl(result.authorizationUrl));
      else throw new Error("Refresh your payment status in Payments before trying again.");
    } catch (e) {
      setCheckoutError(e instanceof Error ? e.message : "Could not start checkout.");
      setBusy(false);
    }
  }
  return (
    <section className="surface mx-auto my-8 max-w-2xl overflow-hidden">
      <div className="bg-[#00101A] p-7 text-white sm:p-10">
        <CalendarDays className="mb-5 text-[#DF9F53]" size={28} aria-hidden="true" />
        <h1 className="text-3xl font-semibold">Every plot. One annual pass.</h1>
        <p className="mt-3 leading-7 text-slate-300">
          Explore all published land listings, brochures, boundary maps and site details with one
          payment.
        </p>
      </div>
      <div className="space-y-5 p-7 sm:p-10">
        <p className="text-3xl font-semibold">
          {naira(access?.amount ?? 30000)}{" "}
          <span className="text-base font-normal text-muted-foreground">for 12 months</span>
        </p>
        <p className="text-sm leading-6 text-muted-foreground">
          Your access covers every published plot for one year from payment confirmation. Land
          purchases and their fees are paid separately. Your pass expires without automatic renewal.
        </p>
        {access?.expiresAt && (
          <p className="text-sm text-amber-800">
            Your previous access ended on {instalmentDate(access.expiresAt)}.
          </p>
        )}
        {!session ? (
          <div className="flex flex-wrap gap-3">
            <Button asChild>
              <Link href={authHref("/sign-in", "/dashboard/explore")}>Sign in to get access</Link>
            </Button>
            <Button asChild variant="outline">
              <Link href={authHref("/sign-up", "/dashboard/explore")}>Create an account</Link>
            </Button>
          </div>
        ) : error ? (
          <div role="alert">
            <p className="text-sm text-red-700">{error}</p>
            <Button className="mt-3" variant="outline" onClick={refresh}>
              Try again
            </Button>
          </div>
        ) : (
          <>
            <label className="flex items-start gap-3 text-sm leading-6">
              <input
                type="checkbox"
                className="mt-1 size-4 shrink-0"
                checked={accepted}
                disabled={busy}
                onChange={(e) => setAccepted(e.target.checked)}
              />
              I agree to pay for one year of catalogue access. Choosing a plot to purchase is a
              separate step.
            </label>
            {checkoutError && (
              <p role="alert" className="text-sm text-red-700">
                {checkoutError}
              </p>
            )}
            <Button
              className="w-full"
              disabled={!accepted || busy || !access}
              onClick={() => void pay()}
            >
              {busy ? (
                <LoaderCircle className="animate-spin" size={17} />
              ) : (
                <CreditCard size={17} />
              )}
              {busy ? "Opening secure checkout…" : "Get annual access · " + naira(access?.amount ?? 30000)}
            </Button>
          </>
        )}
      </div>
    </section>
  );
}

export function AnnualAccessStatus() {
  const access = usePropertyResource<CatalogueAccess>("/catalogue-access");
  return (
    <div className="surface mt-6 flex flex-wrap items-center justify-between gap-4 p-5">
      <div>
        <h2 className="font-semibold">Annual plot access</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {access.loading
            ? "Checking access…"
            : access.error
              ? access.error
              : access.data?.active
                ? "Access to all plots until " + instalmentDate(access.data.expiresAt!)
                : "Explore every published plot for ₦30,000 a year."}
        </p>
      </div>
      <Button asChild variant="outline">
        <Link href="/dashboard/explore">
          {access.data?.active ? "Explore plots" : "Activate access"}
        </Link>
      </Button>
    </div>
  );
}
