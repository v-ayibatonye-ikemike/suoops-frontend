import type { Metadata } from "next";
import { Suspense } from "react";
import { FileText, MessageCircle, Wallet } from "lucide-react";

import { getPublicStats } from "@/api/public";
import { FAQ, Features } from "@/components/landing/features";
import { CTASection, Footer, Navigation } from "@/components/landing/layout";
import { Pricing } from "@/components/landing/pricing";
import { Testimonials } from "@/components/landing/testimonials";
import { publicPageSeo } from "@/lib/seo";
import { InvoiceAppHero } from "./invoice-app-hero";

// Paid-search landing page: kept out of search results so it never competes with the homepage.
const INVOICE_APP_TITLE = "Orders, bookings and instant invoices for Nigerian small businesses";
const INVOICE_APP_DESCRIPTION =
  "Take orders and bookings, send instant branded invoices on WhatsApp and get paid without the endless DMs. Free to start, from ₦50 per invoice.";

export const metadata: Metadata = {
  title: INVOICE_APP_TITLE,
  description: INVOICE_APP_DESCRIPTION,
  robots: { index: false, follow: true },
  ...publicPageSeo("/invoice-app", `${INVOICE_APP_TITLE} | SuoOps`, INVOICE_APP_DESCRIPTION),
};

const MIN_BUSINESSES_TO_SHOW = 20;

const STEPS = [
  { Icon: FileText, title: "Create the invoice", body: "Add your customer and items. Your logo, business name and bank details are added for you." },
  { Icon: MessageCircle, title: "Send it on WhatsApp", body: "Share the invoice link on WhatsApp or email. Your customer sees exactly what to pay and how." },
  { Icon: Wallet, title: "See who has paid", body: "Mark payments as they arrive and get a branded receipt. Paid, pending and overdue are always clear." },
];

export default async function InvoiceAppPage() {
  const stats = await getPublicStats();
  const count = stats && stats.businesses_invoicing >= MIN_BUSINESSES_TO_SHOW ? stats.businesses_invoicing : null;

  return (
    <div className="min-h-screen bg-brand-evergreen">
      <Suspense>
        <Navigation />
      </Suspense>
      <main id="main-content">
        <Suspense>
          <InvoiceAppHero businessesInvoicing={count} />
        </Suspense>
        <section id="how-it-works" aria-labelledby="steps-title" className="scroll-mt-20 bg-brand-mint px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
          <div className="mx-auto max-w-6xl">
            <h2 id="steps-title" className="text-3xl font-bold text-brand-evergreen sm:text-4xl">Your first invoice in three steps</h2>
            <ol className="mt-6 grid gap-5 sm:grid-cols-3">
              {STEPS.map(({ Icon, title, body }, i) => (
                <li key={title} className="rounded-xl bg-white p-5">
                  <Icon className="h-6 w-6 text-brand-teal" aria-hidden />
                  <h3 className="mt-3 text-lg font-bold text-brand-evergreen">{i + 1}. {title}</h3>
                  <p className="mt-2 text-sm text-brand-charcoal/80">{body}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>
        <Features />
        <Testimonials />
        <Suspense>
          <Pricing />
        </Suspense>
        <FAQ />
        <Suspense>
          <CTASection />
        </Suspense>
      </main>
      <Footer />
    </div>
  );
}
