"use client";

import { Suspense, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { MessageCircle, Plus, Receipt } from "lucide-react";

import { apiClient } from "@/api/client";
import { components } from "@/api/types.generated";
import { InvoiceListWithDetail } from "@/features/invoices/invoice-list-with-detail";
import { InvoiceStatusCard } from "@/features/invoices/invoice-status-card";
import { CashPositionCard } from "@/features/dashboard/cash-position-card";
import { CommerceCopilot } from "@/features/dashboard/commerce-copilot";
import { ProfessionalismScoreCard } from "@/features/dashboard/professionalism-score-card";
import { DashboardNudges } from "@/features/dashboard/dashboard-nudges";
import { useNewInvoiceDrawer } from "@/features/dashboard/new-invoice-provider";
import { WhatsAppQuickCreate } from "@/features/dashboard/whatsapp-quick-create";
import { ActivationJourney } from "@/features/dashboard/activation-journey";
import { SellerWorklist } from "@/features/dashboard/seller-worklist";
import { CustomerActivity } from "@/features/dashboard/customer-activity";
import { useTeamRole } from "@/features/settings/use-team-role";
import { NextStepsHomeCard } from "@/features/next-steps/next-steps-home-card";
import { NicheConfirmCard } from "@/features/business-niche/niche-confirm-card";

type CurrentUser = components["schemas"]["UserOut"];

function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

function DashboardHero() {
  const newInvoice = useNewInvoiceDrawer();
  const { data: user } = useQuery<CurrentUser>({
    queryKey: ["currentUser"],
    queryFn: async () => {
      const response = await apiClient.get<CurrentUser>("/users/me");
      return response.data;
    },
    staleTime: 5 * 60 * 1000,
  });
  const firstName = (user?.name || user?.email || "there").split(/[\s@]/)[0];
  return (
    <div className="mb-5 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
      <div className="min-w-0 break-words">
        <p className="text-sm font-medium text-brand-muted">
          {greeting()}, {firstName}
        </p>
        <h1 className="mt-1 text-2xl font-bold text-brand-text sm:text-3xl">
          Your business today
        </h1>
        <p className="mt-2 max-w-xl text-sm text-brand-textMuted">
          Still owed? Create an invoice. Already paid? Record a sale for a receipt.
        </p>
      </div>
      <div role="group" aria-label="Invoice and sales actions" className="grid min-w-0 grid-cols-1 gap-2 sm:grid-cols-2 lg:shrink-0">
        <button type="button" onClick={() => newInvoice.open()}
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-brand-evergreen px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-teal">
          <Plus className="h-5 w-5" />
          Create an invoice
        </button>
        <button type="button" onClick={() => newInvoice.openQuickSale()}
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-brand-border bg-white px-4 py-2.5 text-sm font-semibold text-brand-jadeText">
          <Receipt className="h-5 w-5" />
          Record a paid sale
        </button>
        <a href="#invoices" className="inline-flex min-h-11 items-center justify-center text-sm font-semibold text-brand-jadeText hover:underline">
          Invoice history
        </a>
        <WhatsAppQuickCreate>
          {({ onClick, href, target, rel }) => {
            const cls =
              "inline-flex min-h-11 items-center justify-center gap-2 text-sm font-semibold text-brand-jadeText hover:underline";
            return href ? (
              <a href={href} target={target} rel={rel} className={cls}>
                <MessageCircle className="h-5 w-5" />
                Create on WhatsApp
              </a>
            ) : (
              <button type="button" onClick={onClick} className={cls}>
                <MessageCircle className="h-5 w-5" />
                Create on WhatsApp
              </button>
            );
          }}
        </WhatsAppQuickCreate>
      </div>
    </div>
  );
}

// Wrap InvoiceListWithDetail in its own Suspense for useSearchParams
function InvoiceListWrapper() {
  return (
    <Suspense
      fallback={
        <div className="h-48 animate-pulse rounded-lg bg-brand-background sm:h-64" />
      }
    >
      <InvoiceListWithDetail />
    </Suspense>
  );
}

export default function DashboardPage() {
  const [insightsOpen, setInsightsOpen] = useState(false);
  const role = useTeamRole();
  const canManageBusiness = !role.loading && !role.error && role.isAdmin;
  return (
          <main className="min-h-screen">
            <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-10">
              <DashboardHero />

              <div className="space-y-4 sm:space-y-6">
                <CashPositionCard />

                <DashboardNudges />
                <NicheConfirmCard enabled={canManageBusiness} />
                {role.error && <div role="alert" className="rounded-xl bg-amber-50 p-4 text-sm text-amber-900">
                  Could not check setup permissions. Sales and invoice history remain available.
                  <button type="button" onClick={() => void role.refresh()} className="ml-2 font-semibold underline">
                    Retry setup permissions
                  </button>
                </div>}
                <ActivationJourney sellerFirst enabled={canManageBusiness} />
                <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-12">
                  <div id="invoices" tabIndex={-1} className="min-w-0 scroll-mt-20 lg:col-span-8">
                    <InvoiceListWrapper />
                  </div>
                  <div className="min-w-0 lg:col-span-4">
                    <div className="space-y-4">
                      <Suspense
                        fallback={
                          <div className="h-48 animate-pulse rounded-lg bg-brand-background sm:h-64" />
                        }
                      >
                        <InvoiceStatusCard />
                      </Suspense>
                    </div>
                    <CustomerActivity />
                    <NextStepsHomeCard />
                  </div>

                </div>
                <SellerWorklist manageShop={canManageBusiness} />
                <details
                  className="rounded-xl border border-brand-border bg-white p-4 sm:p-5"
                  onToggle={(event) => setInsightsOpen(event.currentTarget.open)}
                >
                  <summary className="cursor-pointer text-sm font-semibold text-brand-text">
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
