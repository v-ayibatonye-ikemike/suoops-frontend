import type { ReactNode } from "react";

import { FEATURES, FEATURE_GROUPS, type Feature } from "@/features/marketing/niche-marketing";
import { MANUAL_FEE_PERCENT, MANUAL_INVOICE_MAX_FEE, MANUAL_INVOICE_MIN_FEE, STOREFRONT_FEE_PERCENT } from "@/constants/pricing";
import { SETUP_HELP_URL, SUPPORT_EMAIL } from "./constants";

const STEPS = [
  { title: "Share your link", body: "Put your store link in your Instagram bio, on WhatsApp Status or on a QR code at your shop." },
  { title: "Customer orders or books", body: "They pick what they want, choose a time or date if needed, and send their details. No app to download." },
  { title: "Review the draft invoice, send it, get paid", body: "SuoOps turns the order into a draft invoice. Check it, send it, and your customer pays through the invoice." },
];

export function HowItWorks() {
  return (
    <section id="how-it-works" aria-labelledby="how-title" className="scroll-mt-20 bg-white px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
      <div className="mx-auto max-w-5xl">
        <h2 id="how-title" className="text-center text-3xl font-bold text-brand-evergreen sm:text-4xl">How it works</h2>
        <ol className="mt-8 grid gap-6 sm:grid-cols-3 sm:gap-8">
          {STEPS.map(({ title, body }, index) => (
            <li key={title} className="flex gap-4 sm:block">
              <span aria-hidden className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-evergreen font-bold text-white">{index + 1}</span>
              <div>
                <h3 className="text-lg font-bold text-brand-evergreen sm:mt-4">{title}</h3>
                <p className="mt-1 text-sm text-brand-charcoal/80 sm:mt-2">{body}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

export function FeatureCards({ features, headingLevel = 3 }: { features: readonly Feature[]; headingLevel?: 3 | 4 }) {
  const Heading = headingLevel === 3 ? "h3" : "h4";
  return (
    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {features.map(({ id, title, body }) => (
        <li key={id} className="rounded-xl bg-brand-mint p-5">
          <Heading className="text-lg font-bold text-brand-evergreen">{title}</Heading>
          <p className="mt-1.5 text-sm text-brand-charcoal/80">{body}</p>
        </li>
      ))}
    </ul>
  );
}

export function Features() {
  return (
    <section id="features" aria-labelledby="features-title" className="scroll-mt-20 bg-white px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
      <div className="mx-auto max-w-6xl">
        <h2 id="features-title" className="text-3xl font-bold text-brand-evergreen sm:text-4xl">Everything you need, nothing extra</h2>
        <div className="mt-8 space-y-10">
          {FEATURE_GROUPS.map((group) => (
            <div key={group.id}>
              <h3 className="text-xl font-bold text-brand-teal sm:text-2xl">{group.title}</h3>
              <div className="mt-4">
                <FeatureCards features={FEATURES.filter((f) => f.group === group.id)} headingLevel={4} />
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

const QUESTIONS: { q: string; a: ReactNode }[] = [
  {
    q: "Do my customers need to download an app?",
    a: "No. Your link opens in any phone browser. Customers order or book, then get your invoice by WhatsApp or email.",
  },
  {
    q: "How much does SuoOps cost?",
    a: `It's free to use. Each invoice you send costs ${MANUAL_FEE_PERCENT}% of the invoice amount, at least ₦${MANUAL_INVOICE_MIN_FEE} and at most ₦${MANUAL_INVOICE_MAX_FEE}. Drafts are free, so you can check them first. If a customer pays through online checkout, they pay a ${STOREFRONT_FEE_PERCENT}% service fee, not you.`,
  },
  {
    q: "How do my customers pay?",
    a: "Through the invoice you send. It shows your bank details and a transfer reference, so you can match the bank alert to the right invoice. Receipts go out when you record the payment.",
  },
  {
    q: "Do I need CAC registration?",
    a: "No. You do not need a CAC number to create a store link, send invoices or keep records.",
  },
  {
    q: "Can you set it up for me?",
    a: (
      <>
        Yes. <a href={SETUP_HELP_URL} className="font-semibold underline">Contact our support team</a> or email{" "}
        <a href={`mailto:${SUPPORT_EMAIL}`} className="font-semibold underline">{SUPPORT_EMAIL}</a>, and we&apos;ll add your
        products, prices, opening hours and logo with you.
      </>
    ),
  },
];

export function FAQ() {
  return (
    <section id="faq" aria-labelledby="faq-title" className="scroll-mt-20 bg-white px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
      <div className="mx-auto max-w-3xl">
        <h2 id="faq-title" className="text-center text-3xl font-bold text-brand-evergreen">Questions business owners ask</h2>
        <div className="mt-8 divide-y divide-brand-teal/15">
          {QUESTIONS.map(({ q, a }) => (
            <details key={q} className="py-3">
              <summary className="flex min-h-11 cursor-pointer items-center font-semibold text-brand-evergreen">{q}</summary>
              <p className="mt-2 text-brand-charcoal/80">{a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
