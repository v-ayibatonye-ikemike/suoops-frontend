"use client";

import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  MessageCircle,
  ArrowRight,
  Zap,
  TrendingUp,
  Bell,
  BarChart3,
  Smartphone,
  CheckCircle2,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { apiClient } from "@/api/client";
import { useOnboardingCompletion } from "@/features/dashboard/onboarding-state";
import { readPreselectedNiche } from "@/features/business-niche/preselect";
import { useBusinessWorkflow } from "@/features/dashboard/business-workflows";
import { MANUAL_INVOICE_MAX_FEE, MANUAL_INVOICE_MIN_FEE } from "@/constants/pricing";
import { getApiErrorMessage } from "@/api/errors";
import { useBusinessNiche, useSetBusinessNiche } from "@/features/business-niche/api";
import { NichePicker } from "@/features/business-niche/niche-picker";
import { getNiche } from "@/features/business-niche/niches";

const BOT_NUMBER = "2348106865807";

interface UserData {
  id?: number;
  name?: string;
  business_name?: string | null;
  invoice_balance?: number;
  has_invoiced?: boolean;
}

/** Step 1: what kind of business is this? Pre-selects the server suggestion. */
function NicheStep({ suggested, onDone }: { suggested: string | null; onDone: () => void }) {
  const save = useSetBusinessNiche();
  const [choice, setChoice] = useState<string | null>(suggested);
  return (
    <section aria-labelledby="niche-step-title" className="mb-6 rounded-2xl bg-white/10 p-5 text-white backdrop-blur">
      <p className="text-xs font-semibold uppercase tracking-wide text-brand-chartreuse">Step 1 of 2</p>
      <h2 id="niche-step-title" className="mt-1 text-lg font-bold">What kind of business do you run?</h2>
      <p className="mt-1 text-sm text-white/80">We use this to set up your store button, your item types and the tips you see. You can change it later in Settings.</p>
      <div className="mt-4">
        <NichePicker value={choice} onChange={setChoice} suggested={suggested} tone="dark" disabled={save.isPending} />
      </div>
      {save.isError && (
        <p role="alert" className="mt-3 rounded-lg bg-white px-3 py-2 text-sm text-red-800">
          {getApiErrorMessage(save.error, "Could not save your business type. Please try again.")}
        </p>
      )}
      <button
        type="button"
        disabled={!choice || save.isPending}
        onClick={() => choice && save.mutate(choice, { onSuccess: onDone })}
        className="mt-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-brand-chartreuse px-5 text-base font-bold text-brand-evergreen disabled:opacity-60"
      >
        {save.isPending ? "Saving…" : "Continue"}
        <ArrowRight aria-hidden className="h-4 w-4" />
      </button>
      <button type="button" onClick={onDone} className="mt-2 min-h-11 w-full text-sm font-medium text-white/80 underline">
        Skip for now
      </button>
    </section>
  );
}

/**
 * Post-signup welcome screen.
 *
 * Structure (top to bottom):
 *   0. Business type (only until it is confirmed or skipped)
 *   1. Hero + two equal CTAs above the fold (WhatsApp + Web)
 *   2. How to create an invoice (step-by-step)
 *   3. What SuoOps does for your business (benefits)
 *   4. More commands you can use
 *
 * UX principles:
 *   - NO auto-popups — user chooses when to act
 *   - Both WhatsApp and Web paths are first-class
 *   - CTAs visible without scrolling
 *   - Educational content below as reference
 */
export default function WelcomeOnboardingPage() {
  const { start } = useBusinessWorkflow();
  const router = useRouter();
  const { data: user, isLoading, isError, refetch } = useQuery<UserData>({
    queryKey: ["currentUser"],
    queryFn: async () => (await apiClient.get<UserData>("/users/me")).data,
    staleTime: 60_000,
  });

  const onboarding = useOnboardingCompletion(user?.id);
  const { markComplete } = onboarding;
  const markOnboardingComplete = () => void markComplete();

  // Already invoiced (e.g. via WhatsApp) or finished welcome on another
  // device: send them to the real dashboard instead of showing this again.
  useEffect(() => {
    if (user?.has_invoiced) {
      void markComplete();
      router.replace("/dashboard");
    } else if (onboarding.status === "complete") {
      router.replace("/dashboard");
    }
  }, [user?.has_invoiced, onboarding.status, markComplete, router]);

  const nicheQuery = useBusinessNiche();
  const [nicheStepDone, setNicheStepDone] = useState(false);
  // A niche picked on a /for or /demo page is being applied in the background.
  const [preselected] = useState(() => readPreselectedNiche());
  const showNicheStep = !nicheStepDone && !preselected && nicheQuery.data != null && !nicheQuery.data.business_niche_confirmed;
  const niche = getNiche(nicheQuery.data?.business_niche);

  const firstName = user?.name?.split(" ")[0] || "there";
  const bizName = user?.business_name || "your business";
  const whatsappLink = `https://wa.me/${BOT_NUMBER}?text=${encodeURIComponent(
    `Hi, I just signed up as ${firstName}. Help me create my first invoice!`
  )}`;

  if (isLoading || user?.has_invoiced || onboarding.status === "complete" || (onboarding.status === "loading" && !isError)) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-gradient-to-b from-brand-evergreen to-brand-teal">
        <div role="status" className="flex flex-col items-center gap-4 text-white">
          <div className="h-10 w-10 animate-spin rounded-full border-4 border-white/30 border-t-white" aria-hidden="true" />
          <p className="text-sm font-medium text-white/90">Setting up your workspace…</p>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-gradient-to-b from-brand-evergreen to-brand-teal">
      <div className="mx-auto max-w-2xl w-full px-4 py-8 sm:px-6 sm:py-12">
        {isError ? (
          <div role="alert" className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white px-4 py-3 text-sm text-slate-800">
            <span>We couldn&apos;t load your account details. You can still get started below.</span>
            <button
              type="button"
              onClick={() => void refetch()}
              className="min-h-11 rounded-lg bg-brand-jade px-4 font-semibold text-white hover:bg-brand-teal"
            >
              Retry
            </button>
          </div>
        ) : null}

        {/* ── Above the fold: Hero + CTAs ── */}
        <div className="text-center text-white mb-6">
          <h1 className="text-2xl font-bold sm:text-3xl">
            Welcome to SuoOps, {firstName}! 🎉
          </h1>
          <p className="mt-2 text-base text-white/80">
            Take orders and bookings, send professional invoices and get paid faster — let&apos;s create your first invoice now
          </p>
        </div>

        {showNicheStep ? (
          <NicheStep suggested={nicheQuery.data?.suggested_niche ?? null} onDone={() => setNicheStepDone(true)} />
        ) : (
        <>
        {nicheStepDone && (
          <p className="mb-2 text-center text-xs font-semibold uppercase tracking-wide text-brand-chartreuse">Step 2 of 2</p>
        )}
        {/* Primary CTA — WhatsApp */}
        <a
          href={whatsappLink}
          target="_blank"
          rel="noopener noreferrer"
          onClick={markOnboardingComplete}
          className="flex w-full items-center justify-center gap-3 rounded-2xl bg-[#128C7E] px-6 py-5 text-lg font-bold text-white shadow-lg transition hover:bg-[#0F7A6D] hover:shadow-xl active:scale-[0.98]"
        >
          <MessageCircle className="h-7 w-7 shrink-0" />
          Create Your First Invoice
        </a>
        <p className="text-center text-xs text-white/80 mt-2">
          Opens WhatsApp — type what you sold, get a PDF. Orders and bookings from your store link show up in your dashboard too.
        </p>

        {/* Secondary CTA — Web dashboard */}
        <Link
          href="/dashboard"
          onClick={markOnboardingComplete}
          className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-white/30 px-5 py-3 text-sm font-medium text-white transition hover:bg-white/10 active:scale-[0.98]"
        >
          Use the Web Dashboard instead
          <ArrowRight className="h-4 w-4" />
        </Link>

        <p className="text-center text-xs text-white/80 mt-6">
          New accounts start with <span className="font-semibold text-brand-chartreuse">₦100 in wallet credit</span> — no card required. Manual invoices cost ₦{MANUAL_INVOICE_MIN_FEE}–₦{MANUAL_INVOICE_MAX_FEE} each.
        </p>
        <p className="mb-6 mt-2 text-center text-sm text-white/80">
          Want a branded first invoice?{" "}
          <button type="button" onClick={() => start("branding")} className="font-semibold text-brand-chartreuse underline">
            Upload your business logo
          </button>
        </p>

        {/* ── Below the fold: Education ── */}

        {/* How to create an invoice */}
        <div className="mb-6 rounded-2xl bg-white/10 backdrop-blur p-5 text-white">
          <h2 className="text-base font-bold mb-4">How it works</h2>
          <div className="space-y-4">
            <div className="flex items-start gap-3">
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-chartreuse text-brand-evergreen text-xs font-bold">1</div>
              <div>
                <p className="text-sm font-semibold">Type what you sold</p>
                <div className="mt-1.5 rounded-lg bg-white/10 px-3 py-2">
                  <p className="font-mono text-sm text-brand-chartreuse">Invoice Joy 08012345678 5000 for hair installation</p>
                </div>
                <p className="text-xs text-white/50 mt-1">
                  Format: <span className="text-white/70">Invoice [name] [phone] [amount] for [item]</span>
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-chartreuse text-brand-evergreen text-xs font-bold">2</div>
              <div>
                <p className="text-sm font-semibold">SuoOps creates a professional PDF</p>
                <p className="text-xs text-white/60">With your business name, bank details, and a unique invoice number</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-chartreuse text-brand-evergreen text-xs font-bold">3</div>
              <div>
                <p className="text-sm font-semibold">Your customer gets payment details on WhatsApp</p>
                <p className="text-xs text-white/60">They can pay using the details in the message. First-time customers may need to reply OK before WhatsApp delivers the PDF.</p>
              </div>
            </div>
          </div>
        </div>

        {/* Benefits */}
        <div className="mb-6 rounded-2xl bg-white/10 backdrop-blur p-5 text-white">
          <h2 className="text-base font-bold mb-4">What SuoOps does for {bizName}</h2>
          {niche && (
            <ul aria-label={`For ${niche.label.toLowerCase()}`} className="mb-4 space-y-2">
              {niche.points.map((point) => (
                <li key={point} className="flex items-start gap-3 text-sm">
                  <CheckCircle2 aria-hidden className="mt-0.5 h-5 w-5 shrink-0 text-brand-chartreuse" />
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex items-start gap-3">
              <Zap className="h-5 w-5 text-brand-chartreuse shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-semibold">30-second invoices</p>
                <p className="text-xs text-white/60">No templates, no forms — just type what you sold</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <TrendingUp className="h-5 w-5 text-brand-chartreuse shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-semibold">Get paid faster</p>
                <p className="text-xs text-white/60">Customers get your bank details on a professional invoice</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Bell className="h-5 w-5 text-brand-chartreuse shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-semibold">Auto payment reminders</p>
                <p className="text-xs text-white/60">SuoOps follows up so you don&apos;t have to</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <BarChart3 className="h-5 w-5 text-brand-chartreuse shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-semibold">Track your money</p>
                <p className="text-xs text-white/60">Revenue, expenses, and who still owes you</p>
              </div>
            </div>
          </div>
        </div>

        {/* More commands */}
        <div className="mb-8 rounded-2xl bg-white/10 backdrop-blur p-5 text-white">
          <h2 className="text-base font-bold mb-3">More things you can do</h2>
          <div className="space-y-2">
            <div className="flex items-center gap-3 rounded-lg bg-white/5 px-3 py-2">
              <Smartphone className="h-4 w-4 text-brand-chartreuse shrink-0" />
              <p className="text-xs"><span className="font-mono text-brand-chartreuse">&quot;Mark INV-001 as paid&quot;</span> <span className="text-white/50">— record a payment</span></p>
            </div>
            <div className="flex items-center gap-3 rounded-lg bg-white/5 px-3 py-2">
              <Smartphone className="h-4 w-4 text-brand-chartreuse shrink-0" />
              <p className="text-xs"><span className="font-mono text-brand-chartreuse">&quot;Show my unpaid invoices&quot;</span> <span className="text-white/50">— see who owes you</span></p>
            </div>
            <div className="flex items-center gap-3 rounded-lg bg-white/5 px-3 py-2">
              <Smartphone className="h-4 w-4 text-brand-chartreuse shrink-0" />
              <p className="text-xs"><span className="font-mono text-brand-chartreuse">&quot;How much did I make this month?&quot;</span> <span className="text-white/50">— business summary</span></p>
            </div>
          </div>
        </div>

        {/* Bottom CTA — repeat for users who scrolled */}
        <a
          href={whatsappLink}
          target="_blank"
          rel="noopener noreferrer"
          onClick={markOnboardingComplete}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#25D366] px-5 py-3.5 text-sm font-bold text-white transition hover:bg-[#20bd5a] active:scale-[0.98]"
        >
          <MessageCircle className="h-5 w-5" />
          Create Your First Invoice
        </a>
        </>
        )}
      </div>
    </main>
  );
}
