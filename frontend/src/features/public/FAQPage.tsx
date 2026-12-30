"use client";

import { useState } from "react";
import { Search } from "lucide-react";
import { PublicLayout } from "@/components/mirai/SiteChrome";
import { EmptyState } from "@/components/mirai/primitives";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Input } from "@/components/ui/input";
import { ArrowUpRight, Compass, FileCheck2, WalletCards } from "lucide-react";

const FAQ: Record<string, [string, string][]> = {
  Buying: [
    [
      "Is MIRAI an estate agent?",
      "No. MIRAI is a technology platform that keeps one verified record per plot. We don't sell investment schemes.",
    ],
    [
      "Can I visit a plot before paying?",
      "Yes. Book an inspection from any plot page. Our field team can meet you on site in Lagos or Ogun.",
    ],
    [
      "Which areas do you cover?",
      "Epe, Ibeju-Lekki, Ikorodu in Lagos, and Sagamu, Mowe/Ofada/Ibafo and Abeokuta in Ogun.",
    ],
  ],
  Payments: [
    [
      "Does ₦30,000 cover every plot?",
      "Mirai Pass covers 12 months of access to published plots. Pay in monthly installments. Land purchases are separate.",
    ],
    [
      "Does paying for access reserve a plot?",
      "No. Contact MIRAI when you choose land to purchase. The team will agree the purchase and payment schedule with you.",
    ],
    [
      "How do I pay?",
      "Make your payment manually and submit the transfer reference in Payments for staff confirmation.",
    ],
    [
      "What if I miss an instalment?",
      "We contact you to agree a new date. No hidden penalty fees are added.",
    ],
  ],
  Documents: [
    [
      "When can I see full documents?",
      "Your annual pass unlocks published listing documents and brochures for all plots. Documents assigned privately to you appear in your Document Vault.",
    ],
    [
      "What does 'Verified' mean?",
      "A named reviewer checked the document against the Lands Registry on the date shown.",
    ],
  ],
  "Site checks": [
    [
      "Is a plot flood-proof?",
      "We never say that. We show what available data says about flooding, with source and date, and recommend a specialist visit where helpful.",
    ],
    [
      "What does 'Not enough data' mean?",
      "We couldn't find a reliable source yet. We show that honestly rather than guessing.",
    ],
  ],
  "Fractional Ownership": [
    [
      "How is a partner matched?",
      "We match buyers wanting the same plot size and area within 3 months. Your identity stays hidden until both agree.",
    ],
    ["What if no one matches?", "Your deposit is refunded in full after 90 days."],
  ],
  Refunds: [
    [
      "Who can help with an annual access payment?",
      "Contact MIRAI with your payment reference for cancellation or payment questions.",
    ],
    ["How long do refunds take?", "Within 21 working days, itemised in writing."],
  ],
};

export default function Page() {
  const [q, setQ] = useState("");
  const groups = Object.entries(FAQ)
    .map(
      ([g, items]) =>
        [g, items.filter(([a, b]) => (a + b).toLowerCase().includes(q.toLowerCase()))] as const,
    )
    .filter(([, i]) => i.length);
  return (
    <div className="landing-page faq-page">
      <PublicLayout>
        <section className="faq-hero marine-surface">
          <div className="faq-hero-copy">
            <p className="estate-eyebrow">The MIRAI guide</p>
            <h1>
              Good questions make
              <br />
              <span>better land decisions.</span>
            </h1>
            <p>
              Find clear answers about plots, documents, payments and the record you keep with
              MIRAI.
            </p>
            <a className="estate-button estate-button-gold" href="#answers">
              Browse answers <ArrowUpRight size={17} />
            </a>
          </div>
          <div className="faq-hero-note" aria-hidden="true">
            <span className="faq-note-mark">03</span>
            <div>
              <strong>One clear record</strong>
              <span>Details you can return to.</span>
            </div>
          </div>
        </section>

        <section id="answers" className="faq-content">
          <div className="faq-intro">
            <p className="estate-eyebrow">Questions, answered</p>
            <h2>Start with what matters to you.</h2>
            <p className="estate-lead">
              Search the guide or open a category. Every answer is written in plain language, with
              the important next step close by.
            </p>
            <div className="faq-quick-links">
              <a href="/how-it-works"><Compass size={17} /> How the process works</a>
              <a href="/plots"><FileCheck2 size={17} /> Browse available plots</a>
              <a href="/fees"><WalletCards size={17} /> Understand access and fees</a>
            </div>
          </div>
          <div className="faq-answer-column">
            <div className="faq-search">
              <Search size={18} aria-hidden="true" />
              <Input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search questions, payments, documents..."
                aria-label="Search questions"
              />
            </div>
            <div className="faq-groups">
              {groups.length === 0 && <EmptyState title="No answers match that. Try another word." />}
              {groups.map(([g, items]) => (
                <section key={g} className="faq-category">
                  <div className="faq-category-heading">
                    <span>{String(groups.findIndex(([name]) => name === g) + 1).padStart(2, "0")}</span>
                    <h3>{g}</h3>
                  </div>
                  <Accordion type="multiple" className="faq-accordion">
                    {items.map(([qq, a]) => (
                      <AccordionItem key={qq} value={qq}>
                        <AccordionTrigger className="text-left">{qq}</AccordionTrigger>
                        <AccordionContent className="text-muted-foreground">{a}</AccordionContent>
                      </AccordionItem>
                    ))}
                  </Accordion>
                </section>
              ))}
            </div>
          </div>
        </section>
      </PublicLayout>
    </div>
  );
}
