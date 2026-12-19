"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { WalletBalanceCard } from "@/components/wallet-balance-card";
import { initializeWalletTopup } from "@/api/subscription";
import { apiClient } from "@/api/client";
import { WALLET_TOPUP_TIERS, walletNaira, FEE_EXPLAINER, manualInvoiceFee, FEE_HEADLINE, invoiceRateLabels } from "@/constants/pricing";
import { InvoiceFeeSchedule } from "@/components/invoice-fee-schedule";
import { useInvoiceQuota } from "@/features/invoices/use-invoice-quota";

export default function TopUpWalletPage() {
  const router = useRouter();
  const [amount, setAmount] = useState<number>(WALLET_TOPUP_TIERS[0]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { data: user, isLoading: userLoading, isError: userError, refetch } = useQuery({
    queryKey: ["currentUser"],
    queryFn: async () => {
      const response = await apiClient.get("/users/me");
      return response.data;
    },
  });

  const walletBalance = walletNaira(user?.wallet_balance_kobo);
  const { data: quota } = useInvoiceQuota();
  const paid = quota?.paid_this_month;
  const rates = invoiceRateLabels(paid);

  const handleTopUp = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await initializeWalletTopup(amount);
      window.location.href = response.authorization_url;
    } catch (err) {
      const e = err as { response?: { data?: { detail?: string } } };
      setError(e.response?.data?.detail || "Failed to start payment. Please try again.");
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-brand-background px-4 py-10">
      <div className="mx-auto max-w-lg">
        <div className="mb-8 text-center">
          <h1 className="text-3xl font-bold text-brand-text">Invoice wallet</h1>
          <a className="inline-flex min-h-11 items-center font-semibold text-brand-jadeText underline" href="/dashboard/subscription/history">View payment history</a>
          <p className="mt-2 text-brand-textMuted">
            {paid == null ? FEE_EXPLAINER : <>
              <strong>{paid} paid this month (Lagos time).</strong>{" "}
              Manual invoices and Quick Sale: {rates.manual} at creation. Online invoices: {rates.online} on payment.
            </>}
          </p>
        </div>

        {/* Current wallet balance */}
        {userError ? <div className="mb-6 rounded-lg bg-red-50 p-4">
          <p role="alert" className="text-sm text-red-800">Could not load your wallet balance.</p>
          <button type="button" onClick={() => void refetch()} className="min-h-11 text-sm font-semibold text-brand-teal underline">Retry wallet</button>
        </div> : userLoading ? <p role="status" className="mb-6 text-brand-textMuted">Loading wallet...</p> : <WalletBalanceCard
          label="Wallet balance"
          naira={walletBalance}
          low={walletBalance < 500}
          subtitle={walletBalance < 500 ? "Running low — top up to keep creating manual invoices." : undefined}
          className="mb-6"
        />}

        <details className="mb-4 text-sm">
          <summary className="min-h-11 cursor-pointer py-3 font-semibold">{FEE_HEADLINE}</summary>
          <InvoiceFeeSchedule />
          <p>Shop customers pay 3% (minimum ₦50).</p>
        </details>
        <h2 className="mb-3 font-semibold">Top up your wallet</h2>
        <div className="mb-6 grid grid-cols-3 gap-3">
          {WALLET_TOPUP_TIERS.map((tier) => (
            <button
              key={tier}
              type="button"
              aria-pressed={amount === tier}
              onClick={() => setAmount(tier)}
              className={`rounded-xl border-2 p-2 text-center transition sm:p-4 ${
                amount === tier
                  ? "border-brand-jade bg-emerald-50 shadow-sm"
                  : "border-slate-200 bg-white hover:border-slate-300"
              }`}
            >
              <p className="text-base font-bold text-brand-text sm:text-lg">₦{tier.toLocaleString()}</p>
              <p className="mt-1 text-[10px] text-brand-textMuted">added to wallet</p>
            </button>
          ))}
        </div>

        {/* Summary + pay */}
        <div className="rounded-2xl border border-brand-border bg-white p-6 shadow-sm">
          <div className="mb-6 rounded-xl border border-brand-border bg-brand-background p-4">
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-brand-textMuted">Top-up</span>
                <span className="font-medium">₦{amount.toLocaleString()}</span>
              </div>
              <div className="flex justify-between border-t border-brand-border pt-2">
                <span className="text-brand-textMuted">New wallet balance</span>
                <span className="font-bold text-brand-jade">
                  {userLoading || userError ? "Balance unavailable" : `₦${(walletBalance + amount).toLocaleString()}`}
                </span>
              </div>
            </div>
            <p className="mt-3 text-[11px] leading-snug text-brand-textMuted">
              <span className="font-semibold text-brand-text">
                Make as many invoices as you want — no monthly limit.
              </span>{" "}
              A ₦100,000 manual invoice would take ₦{manualInvoiceFee(100_000, paid)} from your wallet
              at {paid == null ? "the starting rate" : "your current rate"}.
            </p>
          </div>

          {error && (
            <div role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</div>
          )}

          <p className="mb-3 text-center text-sm text-brand-textMuted">
            <Lock className="mr-1 inline-block h-3 w-3 align-text-bottom" />
            Paystack adds its processing fee at checkout. Your wallet receives the full ₦{amount.toLocaleString()}.
          </p>
          <Button
            onClick={handleTopUp}
            disabled={isLoading || userLoading || userError}
            className="w-full bg-brand-primary py-3 text-white hover:bg-brand-primary/90"
            size="lg"
          >
            {isLoading ? "Processing..." : `Top up ₦${amount.toLocaleString()}`}
          </Button>
        </div>

        <div className="mt-6 text-center">
          <button onClick={() => router.back()} className="min-h-11 px-3 text-sm text-brand-textMuted hover:text-brand-text">
            ← Back
          </button>
        </div>
      </div>
    </div>
  );
}
