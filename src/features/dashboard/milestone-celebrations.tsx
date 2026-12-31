"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Gift, X } from "lucide-react";
import { toast } from "react-hot-toast";

import { apiClient } from "@/api/client";
import { trackFirstPaymentReceived } from "@/lib/gtag-events";

import type { ActivationState } from "./activation-journey";

export type Milestone = "first_invoice" | "first_store_order" | "first_payment";

/** Server milestone timestamps (ISO). Undefined when the API predates them. */
export interface MilestoneTimes {
  first_invoice_at?: string | null;
  first_store_order_at?: string | null;
  first_paid_at?: string | null;
}

export const CELEBRATION_WINDOW_MS = 72 * 60 * 60 * 1000;

const FIELDS: [Milestone, keyof MilestoneTimes][] = [
  ["first_payment", "first_paid_at"],
  ["first_invoice", "first_invoice_at"],
  ["first_store_order", "first_store_order_at"],
];

export function milestoneKey(userId: number, milestone: Milestone): string {
  return `suoops_milestone:${userId}:${milestone}`;
}

export function hasSeenMilestone(userId: number, milestone: Milestone): boolean {
  try {
    return window.localStorage.getItem(milestoneKey(userId, milestone)) !== null;
  } catch {
    // Without storage we cannot promise "once", so never celebrate.
    return true;
  }
}

export function markMilestoneSeen(userId: number, milestone: Milestone) {
  try {
    window.localStorage.setItem(milestoneKey(userId, milestone), String(Date.now()));
  } catch {
    // non-fatal
  }
}

/**
 * Milestones to celebrate now: the server says it happened in the last 72h
 * and this device has not celebrated it. Missing timestamps (older API) never
 * celebrate, so long-standing businesses are not congratulated by mistake.
 */
export function pendingMilestones(
  times: MilestoneTimes | undefined,
  seen: (milestone: Milestone) => boolean,
  now = Date.now(),
): Milestone[] {
  if (!times) return [];
  return FIELDS.filter(([milestone, field]) => {
    const at = Date.parse(times[field] ?? "");
    return Number.isFinite(at) && now - at <= CELEBRATION_WINDOW_MS && !seen(milestone);
  }).map(([milestone]) => milestone);
}

const TOASTS: Record<Exclude<Milestone, "first_payment">, string> = {
  first_invoice: "Your first invoice is out! Next: get paid.",
  first_store_order: "Your first store order is in! Check it and send the invoice.",
};

type ReferSummary = { credit_per_referral_naira?: number };

function Confetti() {
  return (
    <div aria-hidden className="confetti-lite pointer-events-none absolute inset-0 overflow-hidden">
      {Array.from({ length: 14 }, (_, i) => <span key={i} />)}
    </div>
  );
}

function FirstPaymentBanner({ onClose }: { onClose: () => void }) {
  const refer = useQuery<ReferSummary>({
    queryKey: ["referSummary"],
    queryFn: async () => (await apiClient.get<ReferSummary>("/referrals/refer")).data,
    staleTime: 60_000,
    retry: false,
  });
  const credit = refer.data?.credit_per_referral_naira ?? 250;
  return (
    <section role="status" aria-labelledby="first-payment-title"
      className="relative overflow-hidden rounded-2xl bg-brand-evergreen p-5 text-white shadow-card">
      <Confetti />
      <button type="button" onClick={onClose} aria-label="Close"
        className="absolute right-2 top-2 flex h-11 w-11 items-center justify-center rounded-lg text-white/80 hover:bg-white/10">
        <X aria-hidden className="h-5 w-5" />
      </button>
      <p className="relative text-3xl" aria-hidden>🎉</p>
      <h2 id="first-payment-title" className="relative mt-1 text-lg font-bold">You got your first payment!</h2>
      <p className="relative mt-1 max-w-md text-sm text-white/85">
        That&apos;s the big one. Know another business owner who should get paid this easily?
      </p>
      <Link href="/dashboard/refer"
        className="relative mt-4 inline-flex min-h-11 items-center gap-2 rounded-xl bg-brand-citrus px-4 text-sm font-bold text-brand-evergreen hover:bg-white">
        <Gift aria-hidden className="h-4 w-4" />
        Refer a business — you both get ₦{credit.toLocaleString()}
      </Link>
    </section>
  );
}

/**
 * One-time celebrations for a business's first invoice, first store order
 * and first payment. Toasts for the first two; a banner with the referral
 * offer for the first payment.
 */
export function MilestoneCelebrations({ enabled = true }: { enabled?: boolean }) {
  const { data: user } = useQuery<{ id: number }>({
    queryKey: ["currentUser"],
    queryFn: async () => (await apiClient.get<{ id: number }>("/users/me")).data,
    staleTime: 5 * 60 * 1000,
    enabled,
  });
  const activation = useQuery<ActivationState>({
    queryKey: ["activationState"],
    queryFn: async () => (await apiClient.get<ActivationState>("/users/me/activation-state")).data,
    staleTime: 60_000,
    retry: false,
    enabled,
  });
  const [showPayment, setShowPayment] = useState(false);

  const userId = user?.id;
  const state = activation.data;
  const firstInvoiceAt = state?.first_invoice_at;
  const firstStoreOrderAt = state?.first_store_order_at;
  const firstPaidAt = state?.first_paid_at;

  useEffect(() => {
    if (!enabled || !userId || typeof window === "undefined") return;
    const pending = pendingMilestones(
      { first_invoice_at: firstInvoiceAt, first_store_order_at: firstStoreOrderAt, first_paid_at: firstPaidAt },
      (milestone) => hasSeenMilestone(userId, milestone),
    );
    if (!pending.length) return;
    const celebratePayment = pending.includes("first_payment");
    for (const milestone of pending) {
      markMilestoneSeen(userId, milestone);
      if (milestone === "first_payment") {
        trackFirstPaymentReceived(userId);
        setShowPayment(true);
      } else if (!celebratePayment) {
        toast.success(TOASTS[milestone], { id: `milestone-${milestone}`, duration: 6000 });
      }
    }
  }, [enabled, userId, firstInvoiceAt, firstStoreOrderAt, firstPaidAt]);

  if (!enabled || !showPayment) return null;
  return <FirstPaymentBanner onClose={() => setShowPayment(false)} />;
}
