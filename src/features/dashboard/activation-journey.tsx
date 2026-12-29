"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  Circle,
  FileText,
  Landmark,
  Package,
} from "lucide-react";
import Link from "next/link";

import { apiClient } from "@/api/client";
import { useBusinessWorkflow, type Workflow } from "./business-workflows";
import { useNewInvoiceDrawer } from "./new-invoice-provider";
import { useClaimSuggestions } from "@/features/next-steps/next-step-provider";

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

function ActivationLink({
  action,
  onCreateInvoice,
}: {
  action: ActivationAction;
  onCreateInvoice: () => void;
}) {
  const className =
    "inline-flex items-center gap-2 rounded-lg bg-brand-jade px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-jadeHover";
  if (action.opensInvoiceDrawer) {
    return (
      <button type="button" className={className} onClick={onCreateInvoice}>
        {action.label}
        <ArrowRight className="h-4 w-4" />
      </button>
    );
  }
  return (
    <Link href={action.href ?? "/dashboard"} className={className}>
      {action.label}
      <ArrowRight className="h-4 w-4" />
    </Link>
  );
}

/** Central "next steps" suggestions that duplicate a setup step, so they are not shown twice. */
const CLAIMED_SUGGESTION: Partial<Record<ActivationAction["id"], string>> = {
  business: "business-profile",
  catalogue: "track-stock",
  bank: "bank-details",
  payments: "online-payments",
  storefront: "open-store",
};

export function ActivationJourney({ sellerFirst = false, enabled = true }: { sellerFirst?: boolean; enabled?: boolean }) {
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
  const next = enabled && state ? getNextActivationAction(state, sellerFirst) : null;
  const claimed = next ? CLAIMED_SUGGESTION[next.id] : undefined;
  useClaimSuggestions("activation", claimed ? [claimed] : []);

  if (!enabled) return null;
  if (isLoading) return <p role="status" className="text-sm text-brand-textMuted">Checking your setup...</p>;
  if (error || !state) return (
    <div role="alert" className="rounded-xl bg-amber-50 p-4 text-sm text-amber-900">
      Could not check your setup. Your workspace is still available.
      <button type="button" onClick={() => void refetch()} className="min-h-11 px-2 font-semibold underline">
        Retry setup
      </button>
    </div>
  );


  const steps = [
    {
      id: "business",
      label: "Complete business profile",
      done: state.business_profile_ready,
      icon: FileText,
    },
    ...(sellerFirst ? [{
      id: "catalogue",
      label: "Add a product or service",
      done: state.product_count > 0,
      icon: Package,
    }] : []),
    {
      id: "bank",
      label: "Add payout / bank details",
      done: state.bank_details_ready,
      icon: Landmark,
    },
    {
      id: "invoice",
      label: "Create first invoice",
      done: state.invoice_count > 0,
      icon: FileText,
    },
    {
      id: "payment",
      label: "Record first payment",
      done: state.paid_invoice_count > 0,
      icon: CheckCircle2,
    },
  ];
  const progress = Math.round(steps.filter((step) => step.done).length / steps.length * 100);

  return (
    <section
      aria-labelledby="activation-title"
      className="mb-6 rounded-2xl border border-emerald-200 bg-white p-5 shadow-card"
    >
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold uppercase tracking-wider text-brand-jadeText">
            {next ? "Your next step" : "Run your business with SuoOps"}
          </p>
          <h2 id="activation-title" className="mt-1 text-lg font-bold text-brand-text">
            {next?.label ?? "Get more from SuoOps"}
          </h2>
          <p className="mt-1 text-sm text-brand-textMuted">
            {next?.description ?? "Choose what helps your business next: brand your invoices, record expenses, or prepare your tax report."}
          </p>
        </div>
        <span className="shrink-0 text-sm font-bold text-brand-jadeText">
          {progress}%
        </span>
      </div>

      <div
        className="mt-4 h-2 overflow-hidden rounded-full bg-emerald-100"
        role="progressbar"
        aria-label="Activation progress"
        aria-valuenow={progress}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div
          className="h-full rounded-full bg-brand-jade transition-all"
          style={{ width: `${progress}%` }}
        />
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        {next && <ActivationLink action={next} onCreateInvoice={newInvoice.open} />}
        {next?.id === "invoice" && (
          <button type="button" onClick={() => start("branding")} className="text-sm font-semibold text-brand-jadeText underline">
            Use your logo on invoices
          </button>
        )}
        <button
          type="button"
          onClick={() => setExpanded((value) => !value)}
          aria-expanded={expanded}
          className="inline-flex items-center gap-1.5 px-1 py-2 text-sm font-semibold text-brand-jadeText hover:text-brand-jadeHover"
        >
          {expanded ? "Hide walkthroughs" : "Choose a walkthrough"}
          <ChevronDown
            className={`h-4 w-4 transition-transform ${expanded ? "rotate-180" : ""}`}
          />
        </button>
      </div>

      {expanded && next && (
        <ul className="mt-4 grid gap-2 border-t border-brand-border pt-4 sm:grid-cols-2">
          {steps.map((step) => {
            const Icon = step.icon;
            return (
              <li key={step.id} className="flex items-start gap-2.5 text-sm">
                {step.done ? (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                ) : (
                  <Circle className="mt-0.5 h-4 w-4 shrink-0 text-slate-300" />
                )}
                <span className={step.done ? "text-slate-500 line-through" : "text-brand-text"}>
                  <span className="inline-flex items-center gap-1">
                    <Icon className="h-3.5 w-3.5" />
                    {step.label}
                  </span>
                </span>
              </li>
            );
          })}
        </ul>
      )}
      {expanded && (
        <ul aria-label="Business workflows" className="mt-4 grid gap-3 border-t border-brand-border pt-4 sm:grid-cols-2">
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
