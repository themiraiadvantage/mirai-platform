import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function Page() {
  return (
    <>
      <p className="eyebrow">Before your next step</p>
      <h1 className="page-title">Your buying guide</h1>
      <p className="page-subtitle">
        What to review, what to pay, and how your ownership record grows.
      </p>
      <div className="mt-8 space-y-6">
        <section className="surface p-6">
          <h2 className="text-2xl">From discovery to ownership</h2>
          <ol className="mt-5 grid gap-4 sm:grid-cols-2">
            {[
              [
                "Discover",
                "Compare plots by location, size, price, payment plan and verification status.",
              ],
              [
                "Review",
                "Read the boundary map, survey beacons, documents and site findings before committing.",
              ],
              [
                "Mirai Pass",
                "Pay ₦30,000 over 12 months. Access begins when the first installment is confirmed.",
              ],
              [
                "Verify",
                "Review the document checks, site status and outstanding issues. Ask for specialist evidence where needed.",
              ],
              [
                "Pay",
                "Agree a plan with MIRAI. Submit each transfer reference from your Land Voucher for staff confirmation.",
              ],
              [
                "Track",
                "Use your Land Voucher for balances, due dates, documents, progress and alerts.",
              ],
              [
                "Complete",
                "Receive final ownership documents once payment, legal and administrative requirements are confirmed.",
              ],
            ].map(([title, copy], i) => (
              <li key={title} className="rounded-xl border border-border p-4">
                <h3 className="text-sm font-medium">
                  <span className="mr-2 text-gold">0{i + 1}</span>
                  {title}
                </h3>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">{copy}</p>
              </li>
            ))}
          </ol>
          <Button asChild className="mt-6">
            <Link href="/dashboard/explore">Explore plots</Link>
          </Button>
        </section>
        <section id="fees" className="surface scroll-mt-24 p-6">
          <h2 className="text-2xl">Annual access and purchase payments</h2>
          <p className="mt-4 text-sm leading-7 text-muted-foreground">
            Annual catalogue access costs ₦30,000 per buyer and covers every published plot for 12
            months. Land prices and legal, survey and documentation costs are separate.
          </p>
          <p className="mt-3 text-sm leading-7 text-muted-foreground">
            Review the access terms before paying. Keep the payment reference and contact support
            about cancellations, missed payments or disputes. Payments require manual confirmation.
            Allocation documents are shared by MIRAI.
          </p>
        </section>
        <section id="checks" className="surface scroll-mt-24 p-6">
          <h2 className="text-2xl">Understanding verification & site checks</h2>
          <p className="mt-4 text-sm leading-7 text-muted-foreground">
            A document being available does not mean ownership is complete. Check its review date,
            reviewer and history. Site assessments cover flooding, height and slope, drainage, soil,
            road access, land-use limits, surroundings, climate and site visits. Each finding needs
            a source, date, reviewer, method and next action. Missing information stays marked as
            not enough data; a desk check does not replace legal review or a specialist visit.
          </p>
          <p className="mt-3 text-sm leading-7 text-muted-foreground">
            Review the findings and source details published on each plot. Land values can rise or
            fall.
          </p>
        </section>
        <section className="surface p-6">
          <h2 className="text-2xl">Fractional Ownership & your records</h2>
          <p className="mt-4 text-sm leading-7 text-muted-foreground">
            Review the terms and your partner agreement in Fractional Ownership. After both buyers accept,
            you can submit your transfer reference for confirmation. Your confirmed contributions
            and allocation documents appear in your account.
          </p>
          <div className="mt-5 flex flex-wrap gap-4 text-sm">
            <Link className="underline" href="/dashboard/co-own">
              View Fractional Ownership
            </Link>
            <Link className="underline" href="/dashboard/profile">
              Open profile
            </Link>
            <a className="underline" href="mailto:hello@mirai.ng">
              Contact support
            </a>
          </div>
        </section>
      </div>
    </>
  );
}
