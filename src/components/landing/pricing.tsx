import { FeaturePreview } from "@/components/feature-preview";
import { InvoiceFeeSchedule } from "@/components/invoice-fee-schedule";
import {
  MANUAL_FEE_PERCENT,
  MANUAL_INVOICE_MAX_FEE,
  MANUAL_INVOICE_MIN_FEE,
  STOREFRONT_FEE_PERCENT,
  STOREFRONT_MAX_FEE,
  STOREFRONT_MIN_FEE,
  formatPrice,
  manualInvoiceFee,
} from "@/constants/pricing";

const BIG = 100_000;
const SMALL = 10_000;

export function Pricing() {
  return (
    <section id="pricing" aria-labelledby="pricing-title" className="scroll-mt-20 bg-brand-mint px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
      <div className="mx-auto max-w-3xl text-center">
        <h2 id="pricing-title" className="text-3xl font-bold text-brand-evergreen sm:text-4xl">
          Free to use. ₦{MANUAL_INVOICE_MIN_FEE}–₦{MANUAL_INVOICE_MAX_FEE} per invoice.
        </h2>
        <p className="mt-3 text-lg text-brand-charcoal/80">
          Online checkout: {STOREFRONT_FEE_PERCENT}%, paid by your customer. No subscription.
        </p>
        <div className="mt-6 grid gap-3 text-left sm:grid-cols-3">
          <div className="rounded-2xl bg-white p-5">
            <p className="text-sm font-semibold text-brand-teal">Your store link</p>
            <p className="mt-1 text-2xl font-bold text-brand-evergreen">Free</p>
            <p className="mt-1 text-sm text-brand-charcoal/80">Get orders and bookings at no cost.</p>
          </div>
          <div className="rounded-2xl bg-white p-5">
            <p className="text-sm font-semibold text-brand-teal">Each invoice you send</p>
            <p className="mt-1 text-2xl font-bold text-brand-evergreen">₦{MANUAL_INVOICE_MIN_FEE}–₦{MANUAL_INVOICE_MAX_FEE}</p>
            <p className="mt-1 text-sm text-brand-charcoal/80">{MANUAL_FEE_PERCENT}% of the invoice, from your wallet.</p>
          </div>
          <div className="rounded-2xl bg-white p-5">
            <p className="text-sm font-semibold text-brand-teal">Online checkout</p>
            <p className="mt-1 text-2xl font-bold text-brand-evergreen">{STOREFRONT_FEE_PERCENT}%</p>
            <p className="mt-1 text-sm text-brand-charcoal/80">Paid by your customer, not you.</p>
          </div>
        </div>
        <details className="mt-4 rounded-2xl bg-white p-5 text-left">
          <summary className="flex min-h-11 cursor-pointer items-center font-semibold text-brand-evergreen">How fees work</summary>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-brand-charcoal/85">
            <li>Getting orders and bookings is free. SuoOps turns each one into a draft invoice.</li>
            <li>Drafts are free. Check and edit the draft first. The fee is charged when you issue the invoice, not when it is paid.</li>
            <li>
              The fee is {MANUAL_FEE_PERCENT}% of the invoice, at least {formatPrice(MANUAL_INVOICE_MIN_FEE)} and at most{" "}
              {formatPrice(MANUAL_INVOICE_MAX_FEE)}. Every invoice costs at least {formatPrice(MANUAL_INVOICE_MIN_FEE)}, even a ₦0 one.
            </li>
            <li>
              Example: a {formatPrice(BIG)} invoice costs {formatPrice(manualInvoiceFee(BIG))}. A {formatPrice(SMALL)} invoice costs{" "}
              {formatPrice(manualInvoiceFee(SMALL))}.
            </li>
            <li>
              With online checkout, your customer pays a {STOREFRONT_FEE_PERCENT}% service fee on top (at least{" "}
              {formatPrice(STOREFRONT_MIN_FEE)}, at most {formatPrice(STOREFRONT_MAX_FEE)} for orders under ₦1 million). You don&apos;t pay it.
            </li>
            <li>Online payments also carry a payment-processing fee. Courier delivery is priced separately by route.</li>
          </ul>
          <FeaturePreview feature="Online checkout" />
          <details className="text-sm text-brand-charcoal/85">
            <summary className="flex min-h-11 cursor-pointer items-center font-semibold text-brand-teal">Fees drop as more invoices get paid each month</summary>
            <InvoiceFeeSchedule />
          </details>
        </details>
      </div>
    </section>
  );
}
