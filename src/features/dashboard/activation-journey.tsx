"use client";

import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, CheckCircle2, ChevronDown, MessageCircle } from "lucide-react";
import Link from "next/link";

import { apiClient } from "@/api/client";
import { useBusinessNiche } from "@/features/business-niche/api";
import { getNiche } from "@/features/business-niche/niches";
import { useClaimSuggestions } from "@/features/next-steps/next-step-provider";
import { useBusinessWorkflow, type Workflow } from "./business-workflows";
import { useStoreStatus } from "./home/use-home-data";
import { useNewInvoiceDrawer } from "./new-invoice-provider";
import { markStoreLinkShared, readStoreLinkShared, STORE_LINK_SHARED_EVENT } from "./store-link-shared";

export interface ActivationState {
  business_profile_ready: boolean;
  bank_details_ready: boolean;
  storefront_enabled: boolean;
  storefront_profile_ready: boolean;
  product_count: number;
  online_payments_enabled: boolean;
  invoice_count: number;
  paid_invoice_count: number;
  progress_percent: number;
  /** Null until welcome is finished; missing on older APIs. */
  onboarding_completed_at?: string | null;
  /** Milestone timestamps; missing on older APIs. */
  first_invoice_at?: string | null;
  first_store_order_at?: string | null;
  first_paid_at?: string | null;
}

const workflows: { id: Workflow; label: string; description: string }[] = [
  { id: "branding", label: "Add your business logo", description: "Upload and review the logo that appears on new invoice PDFs." },
  { id: "whatsapp", label: "Create an invoice in WhatsApp", description: "Create in chat and review the saved invoice on the web." },
  { id: "expenses", label: "Record a business expense", description: "Record what you spent, then review your insights." },
  { id: "insights", label: "Review your business performance", description: "Check sales, expenses, and outstanding invoices." },
  { id: "tax", label: "Set up tax and review a report", description: "Check your tax profile, review a period, and open the report PDF." },
  { id: "inventory", label: "Add products to inventory", description: "Add an item, then select it on an invoice without sending it." },
  { id: "payments", label: "Enable online payments", description: "Review eligibility and opt in to online collections." },
  { id: "storefront", label: "Publish your storefront", description: "Set up your shop and copy its live link." },
  { id: "team", label: "Invite your team", description: "Send an invitation to someone who helps run the business." },
];

export type ActivationAction = {
  id: "business" | "catalogue" | "bank" | "invoice" | "payments" | "payment" | "storefront";
  label: string;
  description: string;
  href?: string;
  opensInvoiceDrawer?: boolean;
};

export function isStorefrontReady(state: ActivationState): boolean {
  return (
    state.storefront_enabled &&
    state.storefront_profile_ready &&
    state.product_count > 0
  );
}

/** Preview features are not prerequisites for completing setup. */
export function getNextActivationAction(
  state: ActivationState,
  sellerFirst = false,
): ActivationAction | null {
  if (!state.business_profile_ready) {
    return {
      id: "business",
      label: "Complete business profile",
      description: "Add the details customers see on your invoices.",
      href: "/dashboard/settings#business-profile",
    };
  }
  if (sellerFirst && state.product_count === 0) {
    return {
      id: "catalogue",
      label: "Add your first product or service",
      description: "Save your items once, then reuse them on invoices. No bank details needed yet.",
      href: "/dashboard/inventory",
    };
  }
  if (!state.bank_details_ready) {
    return {
      id: "bank",
      label: "Add bank details before invoicing",
      description: "Use your own account for direct transfers. Check the account name before sharing an invoice.",
      href: "/dashboard/settings#bank-details",
    };
  }
  if (state.invoice_count === 0) {
    return {
      id: "invoice",
      label: "Create your first invoice",
      description: "Use the web form or the WhatsApp button above. Add your logo first if you want it on this invoice.",
      opensInvoiceDrawer: true,
    };
  }
  if (state.paid_invoice_count === 0) {
    return {
      id: "payment",
      label: "Collect your first payment",
      description: "Share an invoice and track it until payment is confirmed.",
      href: "/dashboard/invoices",
    };
  }
  return null;
}

export type FirstPaymentStepId = "niche" | "share" | "paid";

export interface FirstPaymentStep {
  id: FirstPaymentStepId;
  title: string;
  description: string;
  done: boolean;
  cta: string;
  href?: string;
  /** Opens the new-invoice drawer instead of navigating. */
  opensInvoiceDrawer?: boolean;
  /** WhatsApp share of the live store link. */
  shareUrl?: string;
}

export interface FirstPaymentInput {
  state: ActivationState;
  nicheKey: string | null;
  nicheConfirmed: boolean;
  storeLink: string | null;
  linkShared: boolean;
}

/** "booking link" for service/stay businesses, "order link" otherwise. */
export function storeLinkNoun(nicheKey: string | null): string {
  const type = getNiche(nicheKey)?.defaultItemType;
  return type === "service" || type === "stay" ? "booking link" : "order link";
}

/** The three steps to a first payment, in order. */
export function getFirstPaymentSteps({ state, nicheKey, nicheConfirmed, storeLink, linkShared }: FirstPaymentInput): FirstPaymentStep[] {
  const niche = nicheConfirmed ? getNiche(nicheKey) : null;
  const noun = storeLinkNoun(niche?.key ?? null);
  const shared = linkShared || state.invoice_count > 0 || state.paid_invoice_count > 0;
  const paid = state.paid_invoice_count > 0;

  const share: FirstPaymentStep = storeLink
    ? {
        id: "share",
        title: `Share your ${noun}`,
        description: `Post it on WhatsApp Status or your bio. Customers tap \u201c${niche?.storefrontCta ?? "Order"}\u201d and you get a draft invoice. Or create an invoice yourself.`,
        done: shared,
        cta: "Share on WhatsApp",
        shareUrl: `https://wa.me/?text=${encodeURIComponent(storeLink)}`,
      }
    : {
        id: "share",
        title: `Get your ${noun}`,
        description: "Add what you sell once and get one link for orders and bookings. Or create an invoice now.",
        done: shared,
        cta: "Set up your store link",
        href: "/dashboard/storefront",
      };

  const getPaid: FirstPaymentStep = !state.bank_details_ready
    ? {
        id: "paid",
        title: "Get paid",
        description: "Add the bank account your customers pay into. It shows on every invoice.",
        done: paid,
        cta: "Add your bank account",
        href: "/dashboard/settings#bank-details",
      }
    : state.invoice_count > 0
      ? {
          id: "paid",
          title: "Get paid",
          description: "When the money lands, mark the invoice paid. SuoOps can remind customers who have not paid.",
          done: paid,
          cta: "See who owes you",
          href: "/dashboard/invoices",
        }
      : {
          id: "paid",
          title: "Get paid",
          description: "Send an invoice with your bank details. When the money lands, mark it paid.",
          done: paid,
          cta: "Create an invoice",
          opensInvoiceDrawer: true,
        };

  return [
    {
      id: "niche",
      title: niche ? `Business type: ${niche.label}` : "Pick your business type",
      description: niche
        ? "Your store button, item types and tips are set for you."
        : "So your store shows the right button and you see the right tools.",
      done: nicheConfirmed,
      cta: "Pick business type",
      href: "/dashboard/settings#business-type",
    },
    share,
    getPaid,
  ];
}

/** Central "next steps" suggestions that duplicate a card step, so they are not shown twice. */
function claimedSuggestions(step: FirstPaymentStep | undefined, state: ActivationState | undefined): string[] {
  if (!step || !state) return [];
  if (step.id === "share" && step.href) return ["open-store"];
  if (step.id === "paid" && !state.bank_details_ready) return ["bank-details"];
  return [];
}

const primary =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-brand-evergreen px-4 text-sm font-semibold text-white transition hover:bg-brand-teal";

function StepAction({ step, onCreateInvoice }: { step: FirstPaymentStep; onCreateInvoice: () => void }) {
  if (step.shareUrl) {
    return (
      <a href={step.shareUrl} target="_blank" rel="noopener noreferrer" className={primary}
        onClick={() => markStoreLinkShared("whatsapp")}>
        <MessageCircle aria-hidden className="h-4 w-4" />
        {step.cta}
      </a>
    );
  }
  if (step.opensInvoiceDrawer) {
    return (
      <button type="button" className={primary} onClick={onCreateInvoice}>
        {step.cta}
        <ArrowRight aria-hidden className="h-4 w-4" />
      </button>
    );
  }
  return (
    <Link href={step.href ?? "/dashboard"} className={primary}>
      {step.cta}
      <ArrowRight aria-hidden className="h-4 w-4" />
    </Link>
  );
}

function useLinkShared(): boolean {
  const [shared, setShared] = useState(false);
  useEffect(() => {
    const sync = () => setShared(readStoreLinkShared());
    sync();
    window.addEventListener(STORE_LINK_SHARED_EVENT, sync);
    return () => window.removeEventListener(STORE_LINK_SHARED_EVENT, sync);
  }, []);
  return shared;
}

/**
 * "Get your first payment": a focused three-step card for new businesses
 * (business type, share the store link or invoice, get paid). Broader setup
 * lives under "Explore more". Hidden once the first payment is in; the
 * celebration is shown by MilestoneCelebrations.
 */
export function ActivationJourney({ enabled = true }: { sellerFirst?: boolean; enabled?: boolean }) {
  const [expanded, setExpanded] = useState(false);
  const { start } = useBusinessWorkflow();
  const newInvoice = useNewInvoiceDrawer();
  const { data: state, isLoading, error, refetch } = useQuery<ActivationState>({
    queryKey: ["activationState"],
    queryFn: async () => {
      const response = await apiClient.get<ActivationState>(
        "/users/me/activation-state",
      );
      return response.data;
    },
    staleTime: 60_000,
    retry: false,
    enabled,
  });
  const niche = useBusinessNiche(enabled);
  const store = useStoreStatus(enabled);
  const linkShared = useLinkShared();

  const storeLink = store.data?.enabled && store.data.link ? store.data.link : null;
  const steps = state
    ? getFirstPaymentSteps({
        state,
        nicheKey: niche.data?.business_niche ?? null,
        nicheConfirmed: Boolean(niche.data?.business_niche_confirmed),
        storeLink,
        linkShared,
      })
    : [];
  const current = steps.find((step) => !step.done);
  useClaimSuggestions("activation", enabled ? claimedSuggestions(current, state) : []);

  if (!enabled) return null;
  if (isLoading) return <div role="status" aria-label="Checking your setup" className="h-40 animate-pulse rounded-2xl bg-brand-background" />;
  if (error || !state) return (
    <div role="alert" className="rounded-xl bg-amber-50 p-4 text-sm text-amber-900">
      Could not check your setup. Your workspace is still available.
      <button type="button" onClick={() => void refetch()} className="min-h-11 px-2 font-semibold underline">
        Retry setup
      </button>
    </div>
  );
  if (state.paid_invoice_count > 0) return null;

  const doneCount = steps.filter((step) => step.done).length;
  const extras = [
    !state.business_profile_ready && { href: "/dashboard/settings#business-profile", label: "Complete your business profile", description: "Add the details customers see on your invoices." },
    state.product_count === 0 && { href: "/dashboard/inventory", label: "Add your first product or service", description: "Save items once and reuse them in your store and on invoices." },
  ].filter(Boolean) as { href: string; label: string; description: string }[];

  return (
    <section
      aria-labelledby="activation-title"
      className="rounded-2xl border border-brand-jade/30 bg-white p-4 shadow-card sm:p-5"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 id="activation-title" className="text-lg font-bold text-brand-text">Get your first payment</h2>
          <p className="mt-0.5 text-sm text-brand-textMuted">Three steps. Most businesses finish in a day.</p>
        </div>
        <span className="shrink-0 rounded-full bg-brand-mint px-2.5 py-1 text-xs font-bold text-brand-evergreen">
          {doneCount} of {steps.length}
        </span>
      </div>

      <div
        className="mt-3 h-2 overflow-hidden rounded-full bg-brand-mint"
        role="progressbar"
        aria-label="Steps to your first payment"
        aria-valuenow={doneCount}
        aria-valuemin={0}
        aria-valuemax={steps.length}
        aria-valuetext={`${doneCount} of ${steps.length} steps done`}
      >
        <div className="h-full rounded-full bg-brand-jade transition-all" style={{ width: `${(doneCount / steps.length) * 100}%` }} />
      </div>

      <ol className="mt-4 space-y-2">
        {steps.map((step, index) => {
          const isCurrent = step === current;
          return (
            <li
              key={step.id}
              aria-current={isCurrent ? "step" : undefined}
              className={`rounded-xl border p-3 ${isCurrent ? "border-brand-jade/50 bg-brand-mint/60" : "border-brand-border"}`}
            >
              <div className="flex items-start gap-3">
                {step.done ? (
                  <CheckCircle2 aria-label="Done" className="mt-0.5 h-6 w-6 shrink-0 text-brand-jade" />
                ) : (
                  <span aria-hidden className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${isCurrent ? "bg-brand-evergreen text-white" : "bg-slate-100 text-slate-600"}`}>
                    {index + 1}
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  {!isCurrent && !step.done && step.href ? (
                    <Link href={step.href} className="font-semibold text-brand-text underline-offset-4 hover:underline">{step.title}</Link>
                  ) : (
                    <p className={`font-semibold ${step.done ? "text-brand-textMuted" : "text-brand-text"}`}>{step.title}</p>
                  )}
                  {(isCurrent || step.done) && <p className="mt-0.5 text-sm text-brand-textMuted">{step.description}</p>}
                  {isCurrent && (
                    <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
                      <StepAction step={step} onCreateInvoice={newInvoice.open} />
                      {step.id === "share" && (
                        <button type="button" onClick={newInvoice.open} className="min-h-11 text-sm font-semibold text-brand-jadeText underline">
                          or create an invoice
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </li>
          );
        })}
      </ol>

      <button
        type="button"
        onClick={() => setExpanded((value) => !value)}
        aria-expanded={expanded}
        className="mt-3 inline-flex min-h-11 items-center gap-1.5 px-1 text-sm font-semibold text-brand-jadeText hover:text-brand-jadeHover"
      >
        Explore more
        <ChevronDown aria-hidden className={`h-4 w-4 transition-transform ${expanded ? "rotate-180" : ""}`} />
      </button>

      {expanded && (
        <ul aria-label="Business workflows" className="mt-2 grid gap-3 border-t border-brand-border pt-4 sm:grid-cols-2">
          {extras.map(({ href, label, description }) => (
            <li key={href} className="rounded-lg border border-brand-border p-3">
              <Link href={href} className="text-sm font-semibold text-brand-jadeText underline">{label}</Link>
              <p className="mt-1 text-sm text-brand-textMuted">{description}</p>
            </li>
          ))}
          {workflows.map(({ id, label, description }) => (
            <li key={id} className="rounded-lg border border-brand-border p-3">
              <button type="button" onClick={() => start(id)} className="text-left text-sm font-semibold text-brand-jadeText underline">
                {label}
              </button>
              <p className="mt-1 text-sm text-brand-textMuted">{description}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
