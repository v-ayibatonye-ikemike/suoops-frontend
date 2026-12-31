"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Gift, X } from "lucide-react";
import { toast } from "react-hot-toast";

import { apiClient } from "@/api/client";
import { useFeatureUsage } from "@/features/next-steps/use-feature-usage";
import { trackFirstPaymentReceived } from "@/lib/gtag-events";

import type { ActivationState } from "./activation-journey";

export type Milestone = "first_invoice" | "first_store_order" | "first_payment";

export interface MilestoneCounts {
  invoiceCount?: number;
  storeOrderCount?: number;
  paidCount?: number;
}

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
 * Milestones to celebrate now. A count of exactly 1 is the server-side
 * guard: businesses already past the milestone (e.g. on a new device) are
 * never congratulated; localStorage keeps it to once per device.
 */
export function pendingMilestones(counts: MilestoneCounts, seen: (milestone: Milestone) => boolean): Milestone[] {
  const out: Milestone[] = [];
  if (counts.paidCount === 1 && !seen("first_payment")) out.push("first_payment");
  if (counts.invoiceCount === 1 && !seen("first_invoice")) out.push("first_invoice");
  if (counts.storeOrderCount === 1 && !seen("first_store_order")) out.push("first_store_order");
  return out;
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
  const usage = useFeatureUsage(enabled);
  const [showPayment, setShowPayment] = useState(false);

  const userId = user?.id;
  const invoiceCount = activation.data?.invoice_count;
  const paidCount = activation.data?.paid_invoice_count;
  const storeOrderCount = usage.data?.storefront_orders_count;

  useEffect(() => {
    if (!enabled || !userId || typeof window === "undefined") return;
    const pending = pendingMilestones(
      { invoiceCount, paidCount, storeOrderCount },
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
  }, [enabled, userId, invoiceCount, paidCount, storeOrderCount]);

  if (!enabled || !showPayment) return null;
  return <FirstPaymentBanner onClose={() => setShowPayment(false)} />;
}
