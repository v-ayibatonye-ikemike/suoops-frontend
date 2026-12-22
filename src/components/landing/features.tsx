"use client";

import { useState } from "react";
import { BellRing, Calculator, CalendarCheck, FileText, Landmark, Link2, MessageCircle, PiggyBank, Receipt, Repeat2, Share2, Wallet } from "lucide-react";
import { SETUP_HELP_URL, SUPPORT_EMAIL } from "./hero";

export function PainPoints() {
  const messages = ["How much is this one?", "Are you free on Saturday?", "Is my cake ready?", "I've sent the money 🙏"];
  return (
    <section id="storefront" aria-labelledby="pain-title" className="scroll-mt-20 bg-brand-mint px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
      <div className="mx-auto grid max-w-6xl items-center gap-10 lg:grid-cols-2">
        <div className="space-y-3" aria-hidden>
          {messages.map((text, i) => (
            <p key={text} className={`w-fit max-w-xs rounded-2xl px-4 py-3 text-brand-charcoal shadow-sm ${i % 2 ? "ml-auto bg-white" : "bg-[#dcf8c6]"}`}>{text}</p>
          ))}
        </div>
        <div>
          <p className="font-semibold text-brand-teal">Sound familiar?</p>
          <h2 id="pain-title" className="mt-2 text-3xl font-bold text-brand-evergreen sm:text-4xl">
            SuoOps answers these for you.
          </h2>
          <p className="mt-4 text-lg text-brand-charcoal/80">
            Your store link shows your prices and free times. Customers send their order, photo and date in one go,
            get your invoice with your bank details, and follow their order on a private tracking link. You stop
            answering the same questions and stop losing orders in old chats.
          </p>
        </div>
      </div>
    </section>
  );
}

export function Professional() {
  const items = [
    { Icon: FileText, title: "Branded invoices and receipts", description: "Your logo, business name, itemised prices and bank details on every invoice. Receipts go out when customers pay." },
    { Icon: MessageCircle, title: "Invoice in seconds", description: "Create an invoice from your dashboard or just send a WhatsApp message. No store needed to start." },
    { Icon: PiggyBank, title: "Track expenses", description: "Record what you spend, with receipt photos, so you know what you really made." },
    { Icon: Calculator, title: "Tax-ready records", description: "Income and expense reports with estimated personal or company income tax, ready for your accountant." },
  ];
  return (
    <section id="professional" aria-labelledby="professional-title" className="scroll-mt-20 bg-white px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
      <div className="mx-auto max-w-6xl">
        <p className="font-semibold text-brand-teal">Look professional from the first invoice</p>
        <h2 id="professional-title" className="mt-2 text-3xl font-bold text-brand-evergreen sm:text-4xl">
          Look professional and stay on top of your money
        </h2>
        <p className="mt-3 max-w-2xl text-lg text-brand-charcoal/80">
          Customers trust a business that sends a proper invoice and receipt. SuoOps gives you both, and keeps your
          sales, expenses and tax records in one place.
        </p>
        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {items.map(({ Icon, title, description }) => (
            <div key={title} className="rounded-xl bg-brand-mint p-5">
              <Icon className="h-6 w-6 text-brand-teal" aria-hidden />
              <h3 className="mt-3 text-lg font-bold text-brand-evergreen">{title}</h3>
              <p className="mt-2 text-sm text-brand-charcoal/80">{description}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export function HowItWorks() {
  return (
    <section id="how-it-works" className="scroll-mt-20 bg-white px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
      <div className="mx-auto max-w-5xl">
        <h2 className="text-center text-3xl font-bold text-brand-evergreen sm:text-4xl">Live in three steps</h2>
        <ol className="mt-8 grid gap-8 sm:grid-cols-3">
          {[
            { title: "Create your free link", description: "Add your products or services, prices and opening hours. Add your business and bank details." },
            { title: "Share it everywhere", description: "Put it in your Instagram bio, WhatsApp Status and TikTok, or print your business card QR code." },
            { title: "Invoice, get paid, track", description: "Review each order or booking, send the invoice, then record the payment and issue a receipt." },
          ].map(({ title, description }, index) => (
            <li key={title}>
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-evergreen font-bold text-white">{index + 1}</span>
              <h3 className="mt-4 text-lg font-bold text-brand-evergreen">{title}</h3>
              <p className="mt-2 text-sm text-brand-charcoal/80">{description}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

const TRADES = [
  {
    key: "food", label: "Cakes & food", title: "Custom orders without the long chat",
    points: [
      "Customers choose a cake, upload their design photo and pick a pickup or delivery date.",
      "Ask for a deposit first, then send the balance invoice. SuoOps works out the amounts.",
      "Customers see when their order is being prepared and when it's ready.",
      "What to prepare today lists every order due, in time order.",
    ],
  },
  {
    key: "fashion", label: "Fashion & tailoring", title: "Client orders with measurements saved",
    points: [
      "Clients send their style photo and the date they need it.",
      "Measurements and preferences stay saved for their next order.",
      "Take a deposit, then collect the balance on pickup.",
    ],
  },
  {
    key: "beauty", label: "Salons & beauty", title: "Bookings that fill your free times only",
    points: [
      "Your services show a Book button. Customers pick from your free times, so no double bookings.",
      "Set how long each service takes and how many customers you can serve at once.",
      "Take a deposit to hold the slot. Reminders go out before the appointment.",
    ],
  },
  {
    key: "events", label: "Photographers & events", title: "Deposits that hold the date",
    points: [
      "Clients book a date and pay a deposit to secure it.",
      "Record part payments as they come in and see the balance at a glance.",
      "The final payment marks the invoice paid and sends a receipt.",
    ],
  },
  {
    key: "sellers", label: "Online sellers", title: "One link for Status, Instagram and TikTok",
    points: [
      "Share picture cards of each product with the price and an order QR code.",
      "Every invoice has a transfer reference, so you can match bank alerts to orders in seconds.",
      "Customers reorder with Order again, and you can see your top customers.",
    ],
  },
] as const;

export function Trades() {
  const [active, setActive] = useState<(typeof TRADES)[number]["key"]>("food");
  const trade = TRADES.find(t => t.key === active)!;
  return (
    <section id="for-your-business" aria-labelledby="trades-title" className="scroll-mt-20 bg-brand-mint px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
      <div className="mx-auto max-w-5xl">
        <h2 id="trades-title" className="text-center text-3xl font-bold text-brand-evergreen sm:text-4xl">Built for how you sell</h2>
        <div role="tablist" aria-label="Business type" className="mt-8 flex gap-2 overflow-x-auto pb-1 sm:justify-center">
          {TRADES.map(t => (
            <button key={t.key} type="button" role="tab" id={`trade-${t.key}`} aria-selected={active === t.key}
              aria-controls="trade-panel" onClick={() => setActive(t.key)}
              className={`min-h-11 shrink-0 rounded-full px-4 text-sm font-semibold transition-colors ${active === t.key ? "bg-brand-evergreen text-white" : "bg-white text-brand-evergreen hover:bg-white/70"}`}>
              {t.label}
            </button>
          ))}
        </div>
        <div id="trade-panel" role="tabpanel" aria-labelledby={`trade-${trade.key}`} className="mt-6 rounded-2xl bg-white p-6 sm:p-8">
          <h3 className="text-2xl font-bold text-brand-evergreen">{trade.title}</h3>
          <ul className="mt-4 space-y-3">
            {trade.points.map(point => (
              <li key={point} className="flex gap-3 text-brand-charcoal/85">
                <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-brand-jade" aria-hidden />{point}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

export function Features() {
  const groups = [
    {
      title: "Get paid and know who paid",
      items: [
        { Icon: Landmark, title: "Transfer references", description: "Each invoice has a code like SUO-7K2Q for the transfer narration. Paste a bank alert to find the invoice." },
        { Icon: Wallet, title: "Part payments", description: "Record money as it arrives. The customer's page shows only what's left to pay." },
        { Icon: BellRing, title: "Match bank alerts", description: "Paste your alerts or upload a statement, and SuoOps suggests which invoice each transfer pays." },
        { Icon: Receipt, title: "Receipts customers trust", description: "Branded receipts show whether a payment was confirmed by SuoOps or recorded by you." },
      ],
    },
    {
      title: "Bring customers back",
      items: [
        { Icon: Repeat2, title: "Order again", description: "Customers repeat their last order in one tap." },
        { Icon: Share2, title: "Picture and business cards", description: "Post product cards and a business card with a Scan to order QR code." },
        { Icon: CalendarCheck, title: "Reminders", description: "Customers are reminded before bookings and when an invoice is still unpaid." },
        { Icon: Link2, title: "Order tracking", description: "A private link shows each customer where their order is, so they don't need to call." },
      ],
    },
  ];
  return (
    <section id="features" className="scroll-mt-20 bg-white px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
      <div className="mx-auto max-w-6xl space-y-12">
        {groups.map(group => (
          <div key={group.title}>
            <h2 className="text-3xl font-bold text-brand-evergreen sm:text-4xl">{group.title}</h2>
            <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {group.items.map(({ Icon, title, description }) => (
                <div key={title} className="rounded-xl bg-brand-mint p-5">
                  <Icon className="h-6 w-6 text-brand-teal" aria-hidden />
                  <h3 className="mt-3 text-lg font-bold text-brand-evergreen">{title}</h3>
                  <p className="mt-2 text-sm text-brand-charcoal/80">{description}</p>
                </div>
              ))}
            </div>
          </div>
        ))}
        <p className="text-center text-brand-charcoal/80">
          Also included: Quick Sale receipts for customers who already paid, team access and invoice verification QR codes.
        </p>
      </div>
    </section>
  );
}

export function FAQ() {
  return (
    <section id="faq" className="scroll-mt-20 bg-white px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
      <div className="mx-auto max-w-3xl">
        <h2 className="text-center text-3xl font-bold text-brand-evergreen">Questions business owners ask</h2>
        <div className="mt-8 divide-y divide-brand-teal/15">
          <details className="py-4">
            <summary className="cursor-pointer py-2 font-semibold text-brand-evergreen">Do my customers need to download an app?</summary>
            <p className="mt-2 text-brand-charcoal/80">No. Your link opens in any phone browser. Customers order or book, then get your invoice and a tracking link by email or WhatsApp.</p>
          </details>
          <details className="py-4">
            <summary className="cursor-pointer py-2 font-semibold text-brand-evergreen">Where does my customer&apos;s money go?</summary>
            <p className="mt-2 text-brand-charcoal/80">Straight to your own bank account. Your invoice shows your bank details, and you record the payment when it arrives.</p>
          </details>
          <details className="py-4">
            <summary className="cursor-pointer py-2 font-semibold text-brand-evergreen">Can I take storefront orders without online payments?</summary>
            <p className="mt-2 text-brand-charcoal/80">Yes. Enable your storefront, list your items and share your link or QR code. Receiving an invoice request is free. The manual invoice fee applies when you issue the invoice. Confirm the transfer in your bank account before handing over the order.</p>
          </details>
          <details className="py-4">
            <summary className="cursor-pointer py-2 font-semibold text-brand-evergreen">Can I invoice as an individual?</summary>
            <p className="mt-2 text-brand-charcoal/80">Yes. You do not need a CAC number to create invoices or keep sales records.</p>
          </details>
          <details className="py-4">
            <summary className="cursor-pointer py-2 font-semibold text-brand-evergreen">What do I need to register?</summary>
            <p className="mt-2 text-brand-charcoal/80">Your name, business name, email, WhatsApp number and bank details. Verification codes usually arrive by email; the screen tells you where to look.</p>
          </details>
          <details className="py-4">
            <summary className="cursor-pointer py-2 font-semibold text-brand-evergreen">What if my customer already paid?</summary>
            <p className="mt-2 text-brand-charcoal/80">Use Quick Sale to record the payment and generate a receipt without asking the customer to pay again.</p>
          </details>
          <details className="py-4">
            <summary className="cursor-pointer py-2 font-semibold text-brand-evergreen">Can you set it up for me?</summary>
            <p className="mt-2 text-brand-charcoal/80">
              Yes. <a href={SETUP_HELP_URL} className="font-semibold underline">Contact our support team</a> or email{" "}
              <a href={`mailto:${SUPPORT_EMAIL}`} className="font-semibold underline">{SUPPORT_EMAIL}</a>, and we&apos;ll set up your
              products, prices, opening hours and logo with you.
            </p>
          </details>
        </div>
      </div>
    </section>
  );
}
