import type { ReactNode } from "react";

import { RequireAuth } from "@/components/common/require-auth";
import { DashboardNav } from "@/components/dashboard/dashboard-nav";
import { MobileTabBar } from "@/components/dashboard/mobile-tab-bar";
import { NewInvoiceProvider } from "@/features/dashboard/new-invoice-provider";
import { PhoneRequiredGate } from "@/features/dashboard/phone-required-gate";
import { WebAssistant } from "@/features/dashboard/web-assistant";
import { NextStepProvider } from "@/features/next-steps/next-step-provider";
import { BusinessWorkflowPanel, BusinessWorkflowProvider } from "@/features/dashboard/business-workflows";
import { PreselectedNicheApplier } from "@/features/business-niche/preselected-niche-applier";

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return (
    <RequireAuth>
      <PreselectedNicheApplier />
      <BusinessWorkflowProvider>
        <NewInvoiceProvider>
          <NextStepProvider>
          <div className="min-h-dvh bg-slate-50 text-slate-950 [overflow-wrap:anywhere] [&_h1]:tracking-tight [&_h2]:tracking-tight [&_table]:tabular-nums [&_:focus-visible]:outline-offset-4 [&_:focus-visible]:outline-emerald-600 [&_[id]]:scroll-mt-24">
            <a href="#workspace" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-2 focus:z-50 focus:rounded-xl focus:bg-white focus:p-3">Skip to workspace</a>
            <DashboardNav />
            {/* Support remains available while phone verification is incomplete. */}
            <PhoneRequiredGate>
              <div id="workspace" tabIndex={-1} className="min-w-0 focus:outline-none">
                <BusinessWorkflowPanel />
                {children}
              </div>
              <WebAssistant />
            </PhoneRequiredGate>
            <MobileTabBar />
          </div>
          </NextStepProvider>
        </NewInvoiceProvider>
      </BusinessWorkflowProvider>
    </RequireAuth>
  );
}
