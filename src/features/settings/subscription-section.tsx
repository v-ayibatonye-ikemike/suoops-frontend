import { ChevronRight, History, PlusCircle } from "lucide-react";
import { WalletBalanceCard } from "@/components/wallet-balance-card";
import {
  walletNaira, WALLET_TOPUP_TIERS, FEE_HEADLINE, FEE_SUMMARY_SHORT, WALLET_FEE_TAGLINE,
} from "../../constants/pricing";

export function SubscriptionSection({ user }: { user: { wallet_balance_kobo?: number } }) {
  const wallet = walletNaira(user.wallet_balance_kobo);
  const low = wallet < 500;

  return (
    <div className="space-y-4 text-sm">
      {typeof user.wallet_balance_kobo === "number" ? <WalletBalanceCard
        label="Invoice wallet"
        naira={wallet}
        low={low}
        subtitle={low ? "Running low — top up to keep creating manual invoices." : WALLET_FEE_TAGLINE}
      /> : <p role="status" className="rounded-xl bg-white p-5">Invoice wallet balance unavailable</p>}
      <div className="divide-y divide-brand-border rounded-xl border border-brand-border bg-white">
        {[
          { href: "/dashboard/billing/purchase", icon: PlusCircle, label: "Top up wallet" },
          { href: "/dashboard/subscription/history", icon: History, label: "View payment history" },
        ].map(({ href, label, icon: Icon }) => (
          <a key={href} href={href} className="flex min-h-12 items-center gap-3 px-5 py-4 font-semibold hover:bg-slate-50">
            <Icon aria-hidden className="h-5 w-5 text-brand-jadeText" />
            <span className="flex-1">{label}</span>
            <ChevronRight aria-hidden className="h-4 w-4" />
          </a>
        ))}
        <details className="px-5 py-4">
          <summary className="cursor-pointer font-semibold">{FEE_HEADLINE}</summary>
          <p className="mt-3">{FEE_SUMMARY_SHORT}</p>
          <p className="mt-2">Top up: {WALLET_TOPUP_TIERS.map(t => `₦${t.toLocaleString()}`).join(" · ")}</p>
        </details>
      </div>
    </div>
  );
}
