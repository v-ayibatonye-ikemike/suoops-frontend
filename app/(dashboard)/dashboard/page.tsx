"use client";

import { useState } from "react";

import { CashPositionCard } from "@/features/dashboard/cash-position-card";
import { CommerceCopilot } from "@/features/dashboard/commerce-copilot";
import { ProfessionalismScoreCard } from "@/features/dashboard/professionalism-score-card";
import { DashboardNudges } from "@/features/dashboard/dashboard-nudges";
import { ActivationJourney } from "@/features/dashboard/activation-journey";
import { MilestoneCelebrations } from "@/features/dashboard/milestone-celebrations";
import { SellerWorklist } from "@/features/dashboard/seller-worklist";
import { CustomerActivity } from "@/features/dashboard/customer-activity";
import { HomeHero } from "@/features/dashboard/home/home-hero";
import { StoreCard } from "@/features/dashboard/home/store-card";
import { NicheToday } from "@/features/dashboard/home/niche-today";
import { RecentInvoices } from "@/features/dashboard/home/recent-invoices";
import { useTeamRole } from "@/features/settings/use-team-role";
import { NextStepsHomeCard } from "@/features/next-steps/next-steps-home-card";
import { useFeatureUsage } from "@/features/next-steps/use-feature-usage";
import { NicheConfirmCard } from "@/features/business-niche/niche-confirm-card";

export default function DashboardPage() {
  const [insightsOpen, setInsightsOpen] = useState(false);
  const role = useTeamRole();
  const usage = useFeatureUsage();
  const canManageBusiness = !role.loading && !role.error && role.isAdmin;
  // Until the first payment, businesses get the focused "Get your first payment" card; then the slim next-step card.
  const beforeFirstPayment = usage.data
    ? (usage.data.paid_invoices_count ?? ((usage.data.invoices_count ?? 0) > 0 ? 1 : 0)) === 0
    : false;

  return (
    <main className="min-h-screen">
      <div className="mx-auto max-w-3xl px-4 py-5 sm:px-6 lg:max-w-5xl lg:py-8">
        <HomeHero canManage={canManageBusiness} />

        <div className="space-y-4">
          <DashboardNudges />
          {role.error && (
            <div role="alert" className="rounded-xl bg-amber-50 p-4 text-sm text-amber-900">
              Could not check setup permissions. Sales and invoice history remain available.
              <button type="button" onClick={() => void role.refresh()} className="ml-2 min-h-11 font-semibold underline">
                Retry setup permissions
              </button>
            </div>
          )}
          <MilestoneCelebrations enabled={canManageBusiness} />
          {beforeFirstPayment && canManageBusiness && <ActivationJourney enabled />}
          <NicheConfirmCard enabled={canManageBusiness && !beforeFirstPayment} />

          <SellerWorklist manageShop={canManageBusiness} />
          <CashPositionCard />

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:items-start">
            {canManageBusiness && <StoreCard />}
            <NicheToday />
          </div>

          <RecentInvoices />

          {!beforeFirstPayment && <NextStepsHomeCard />}
          <CustomerActivity />

          <details
            className="rounded-xl border border-brand-border bg-white p-4 sm:p-5"
            onToggle={(event) => setInsightsOpen(event.currentTarget.open)}
          >
            <summary className="min-h-11 cursor-pointer text-sm font-semibold text-brand-text">
              Business insights &amp; account health
            </summary>
            {insightsOpen && (
              <div className="mt-4 grid items-start gap-4 lg:grid-cols-[2fr_1fr]">
                <CommerceCopilot />
                <ProfessionalismScoreCard />
              </div>
            )}
          </details>
        </div>
      </div>
    </main>
  );
}
