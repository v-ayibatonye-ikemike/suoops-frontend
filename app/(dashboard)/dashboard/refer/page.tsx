"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { CheckCircle2, Copy, Gift, MessageCircle } from "lucide-react";
import toast from "react-hot-toast";

import { apiClient } from "@/api/client";
import { components } from "@/api/types.generated";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { copyText } from "@/lib/download";
import { whatsAppShareHref } from "@/features/referrals/share";

type ReferSummary = components["schemas"]["ReferSummaryResponse"];

const STATUS_LABELS: Record<string, string> = {
  joined: "Joined",
  first_paid_invoice: "First paid invoice",
  activated: "Activated",
};

const STATUS_STYLES: Record<string, string> = {
  joined: "bg-slate-100 text-slate-700",
  first_paid_invoice: "bg-emerald-50 text-emerald-800",
  activated: "bg-brand-jade/15 text-brand-evergreen",
};

function formatDate(value: string | null | undefined): string {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? ""
    : date.toLocaleDateString("en-NG", { day: "numeric", month: "short", year: "numeric" });
}

const fmt = (n: number) => `₦${n.toLocaleString()}`;

export default function ReferPage() {
  const [copied, setCopied] = useState(false);
  const { data, isLoading, error, refetch, isFetching } = useQuery<ReferSummary>({
    queryKey: ["referSummary"],
    queryFn: async () => (await apiClient.get<ReferSummary>("/referrals/refer")).data,
    staleTime: 60_000,
  });

  if (isLoading) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-10" aria-busy="true">
        <div className="animate-pulse space-y-4">
          <div className="h-8 w-56 rounded bg-slate-200" />
          <div className="h-32 rounded-2xl bg-slate-100" />
        </div>
      </main>
    );
  }

  if (error || !data) {
    return (
      <main className="mx-auto max-w-3xl space-y-4 px-4 py-6 sm:px-6">
        <h1 className="text-2xl font-bold text-brand-text">Refer a business</h1>
        <p role="alert" className="text-sm text-red-800">Could not load your referral link.</p>
        <button type="button" disabled={isFetching} onClick={() => void refetch()}
          className="min-h-11 font-semibold text-brand-teal underline">
          Try again
        </button>
      </main>
    );
  }

  const credit = data.credit_per_referral_naira;
  const referrals = data.referrals ?? [];

  const copyLink = async () => {
    if (!await copyText(data.link)) {
      toast.error("Could not copy the link. Select and copy it instead.");
      return;
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <main className="mx-auto max-w-3xl px-4 py-6 sm:px-6 sm:py-10">
      <div className="mb-6">
        <h1 className="flex items-center gap-2 text-2xl font-bold text-brand-text sm:text-3xl">
          <Gift className="h-7 w-7 text-brand-jade" aria-hidden />
          Refer a business
        </h1>
        <p className="mt-2 text-sm text-brand-textMuted">
          {data.is_influencer
            ? `Share your link. Each business that joins gets ${fmt(credit)} invoice credit after their first paid invoice, and you earn your partner rewards.`
            : `Share your link with another business owner. When they get their first paid invoice, you both get ${fmt(credit)} credit for invoice fees.`}
        </p>
      </div>

      <Card className="mb-6 border-brand-jade/30 bg-brand-jade/10">
        <CardContent className="space-y-3 p-4">
          <p className="text-xs font-medium uppercase tracking-wide text-brand-textMuted">Your link</p>
          <p className="break-all font-mono text-sm text-brand-primary">{data.link}</p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <button type="button" onClick={copyLink}
              className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg bg-brand-jade px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-jade/80">
              {copied ? <CheckCircle2 className="h-4 w-4" aria-hidden /> : <Copy className="h-4 w-4" aria-hidden />}
              {copied ? "Copied!" : "Copy link"}
            </button>
            <a href={whatsAppShareHref(data.link, credit)} target="_blank" rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-800">
              <MessageCircle className="h-4 w-4" aria-hidden />
              Share on WhatsApp
            </a>
          </div>
        </CardContent>
      </Card>

      <div className="mb-6 grid grid-cols-2 gap-3">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-medium uppercase tracking-wide text-brand-textMuted">Credit earned</p>
            <p className="mt-1 text-2xl font-bold text-brand-primary">{fmt(data.credits_earned_naira)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-medium uppercase tracking-wide text-brand-textMuted">Businesses referred</p>
            <p className="mt-1 text-2xl font-bold text-brand-primary">{referrals.length}</p>
          </CardContent>
        </Card>
      </div>

      <Card className="mb-6">
        <CardHeader>
          <h2 className="text-lg font-semibold text-brand-text">Businesses you referred</h2>
        </CardHeader>
        <CardContent>
          {referrals.length === 0 ? (
            <p className="text-sm text-brand-textMuted">
              No one has joined with your link yet. Share it on WhatsApp with a business owner you know.
            </p>
          ) : (
            <ul className="divide-y divide-brand-border">
              {referrals.map((r) => (
                <li key={r.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-brand-text">{r.business_name}</p>
                    <p className="text-xs text-brand-textMuted">Joined {formatDate(r.joined_at)}</p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_STYLES[r.status] ?? STATUS_STYLES.joined}`}>
                      {STATUS_LABELS[r.status] ?? r.status}
                    </span>
                    {r.credit_naira > 0 && (
                      <span className="text-xs text-emerald-800">+{fmt(r.credit_naira)} credit</span>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <div className="space-y-1 text-xs text-brand-textMuted">
        <p>
          Credit goes into your SuoOps wallet and can only pay invoice fees. It is not cash.
          The new business must verify its phone number, and the first paid invoice must be for a real customer.
        </p>
        {data.is_influencer ? (
          <p><Link href="/dashboard/earnings" className="font-semibold text-brand-teal underline">See your earnings</Link></p>
        ) : (
          <p>You can earn credit for up to {data.monthly_cap} businesses each month ({data.credits_this_month} so far this month).</p>
        )}
      </div>
    </main>
  );
}
