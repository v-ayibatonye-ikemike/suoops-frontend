"use client";

import { CreditCard, Receipt, Store } from "lucide-react";
import { FeaturePreview } from "@/components/feature-preview";
import { InvoiceFeeSchedule } from "@/components/invoice-fee-schedule";
import {
  MANUAL_FEE_PERCENT,
  ONLINE_INVOICE_PERCENT,
  ONLINE_CAP_DESCRIPTION,
  HIGH_VALUE_NAIRA,
  onlineInvoiceFeeKobo,
  MANUAL_INVOICE_MIN_FEE,
  MANUAL_FEE_CAP_DESCRIPTION,
  STOREFRONT_FEE_PERCENT,
  STOREFRONT_MIN_FEE,
  STOREFRONT_MAX_FEE,
  FEE_CAP_TIER_NAIRA,
  manualInvoiceFee,
  storefrontFee,
  formatPrice,
} from "@/constants/pricing";

const exampleAmount = 100_000;

export function Pricing() {
  return (
    <section id="pricing" className="scroll-mt-20 bg-brand-mint px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
      <div className="mx-auto max-w-5xl">
        <div className="text-center">
          <h2 className="text-3xl font-bold text-brand-evergreen sm:text-4xl">No monthly subscription. Clear usage fees.</h2>
          <p className="mx-auto mt-4 max-w-2xl text-lg text-brand-charcoal/80">Creating an account is free. The minimum sale is ₦100, before fees and delivery.</p>
        </div>
        <div className="mx-auto mt-8 max-w-2xl space-y-4">
          <div className="rounded-2xl border border-brand-teal/20 bg-white p-6">
            <Receipt className="h-7 w-7 text-brand-teal" aria-hidden />
            <h3 className="mt-3 text-xl font-bold text-brand-evergreen">Manual invoices &amp; Quick Sale</h3>
            <p className="mt-3 text-3xl font-bold text-brand-evergreen">Starts at {MANUAL_FEE_PERCENT}%</p>
            <p className="mt-2 text-sm text-brand-charcoal/80">Minimum {formatPrice(MANUAL_INVOICE_MIN_FEE)}, {MANUAL_FEE_CAP_DESCRIPTION}. Charged from your prepaid wallet when you create an invoice, not when it is paid.</p>
            <p className="mt-4 rounded-lg bg-brand-mint p-3 text-sm font-semibold text-brand-evergreen">At the starting rate, a {formatPrice(exampleAmount)} invoice costs {formatPrice(manualInvoiceFee(exampleAmount))}. After 15 paid this month it costs ₦100, and after 30 just ₦50.</p>
            <details>
              <summary className="cursor-pointer py-3 font-semibold text-brand-teal">Monthly paid volume discounts</summary>
              <InvoiceFeeSchedule />
            </details>
          </div>
          <details>
            <summary className="cursor-pointer py-3 font-semibold text-brand-teal">Other service fees and conditions</summary>
            <FeaturePreview feature="Online payments, shops and delivery" />
            <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-2xl border border-brand-teal/20 bg-white p-6">
            <CreditCard className="h-7 w-7 text-brand-teal" aria-hidden />
            <h3 className="mt-3 text-xl font-bold text-brand-evergreen">Online invoices</h3>
            <p className="mt-3 text-3xl font-bold text-brand-evergreen">Starts at {ONLINE_INVOICE_PERCENT}%</p>
            <p className="mt-2 text-sm text-brand-charcoal/80">₦0 to create. We deduct the fee from your proceeds only when your customer pays. Minimum ₦50. Capped at {ONLINE_CAP_DESCRIPTION}.</p>
            <p className="mt-4 rounded-lg bg-brand-mint p-3 text-sm font-semibold text-brand-evergreen">At the starting rate, a {formatPrice(exampleAmount)} payment costs {formatPrice(onlineInvoiceFeeKobo(exampleAmount * 100) / 100)}. After 90 paid this month it costs ₦50.</p>
            <details className="mt-4 text-sm text-brand-charcoal/80">
              <summary className="cursor-pointer py-2 font-semibold text-brand-teal">Which invoices qualify?</summary>
              <p className="mt-2">New naira invoices created with online payments enabled. The same rate applies to bank transfer, card and crypto where available. Quick Sale uses manual pricing.</p>
            </details>
          </div>
          <div className="rounded-2xl border border-brand-teal/20 bg-white p-6">
            <Store className="h-7 w-7 text-brand-teal" aria-hidden />
            <h3 className="mt-3 text-xl font-bold text-brand-evergreen">Online shop orders</h3>
            <p className="mt-2 text-sm text-brand-charcoal/80">This fee only applies to online checkout. Manual storefront requests are free to receive. You pay the manual invoice fee when you issue the invoice.</p>
            <p className="mt-3 text-3xl font-bold text-brand-evergreen">{STOREFRONT_FEE_PERCENT}%</p>
            <p className="mt-2 text-sm text-brand-charcoal/80">The customer pays this service fee at checkout, only on paid orders. Minimum {formatPrice(STOREFRONT_MIN_FEE)}; capped at {formatPrice(STOREFRONT_MAX_FEE)} for orders below {formatPrice(HIGH_VALUE_NAIRA)}.</p>
            <p className="mt-4 rounded-lg bg-brand-mint p-3 text-sm font-semibold text-brand-evergreen">Example: a {formatPrice(exampleAmount)} order adds a {formatPrice(storefrontFee(exampleAmount))} service fee.</p>
            <details className="mt-4 text-sm text-brand-charcoal/80">
              <summary className="cursor-pointer py-2 font-semibold text-brand-teal">What about larger orders?</summary>
              <p className="mt-2">The cap is ₦4,000 at exactly ₦1 million. Above that, add {formatPrice(STOREFRONT_MAX_FEE)} for each additional {formatPrice(FEE_CAP_TIER_NAIRA)} or part thereof.</p>
            </details>
          </div>
            </div>
        <p className="mt-3 rounded-xl border border-brand-teal/20 bg-white p-4 text-sm text-brand-charcoal">
          <strong>Other charges:</strong> online payments also carry a payment-processing fee. Courier delivery is priced separately by route and availability. These are additional to the service fees above.
        </p>
          </details>
        </div>
      </div>
    </section>
  );
}
