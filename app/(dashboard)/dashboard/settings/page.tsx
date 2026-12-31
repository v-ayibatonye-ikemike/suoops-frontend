"use client";
import { FeaturePreview } from "@/components/feature-preview";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Mail } from "lucide-react";
import { DailyRecapPreference } from "@/features/settings/daily-recap-preference";
import { RetentionPreferences } from "@/features/settings/retention-preferences";
import { useLogout } from "@/features/auth/use-auth-session";
import { getMerchantVerification, verificationSummary } from "@/api/merchant-verification";
import { apiClient } from "@/api/client";
import type { components } from "@/api/types";
import { BankDetailsForm } from "@/features/settings/bank-details-form";
import { TeamManagementSection } from "@/features/settings/team-management-section";
import { LogoUpload, StorefrontCoverUpload } from "@/features/settings/logo-upload";
import { PhoneNumberSection } from "@/features/settings/phone-number-section";
import { PaymentsStorefrontSection } from "@/features/settings/payments-storefront-section";
import { ProfileSection } from "@/features/settings/profile-section";
import { AIPreferencesSection } from "@/features/settings/ai-preferences-section";
import { MerchantVerificationSection } from "@/features/settings/merchant-verification-section";
import { SettingsNavigation, type SettingsScreen } from "@/features/settings/settings-navigation";
import { RecordsExportSection } from "@/features/settings/records-export-section";
import { BusinessNicheSection } from "@/features/business-niche/business-niche-section";

type CurrentUser = components["schemas"]["UserOut"] & { wallet_balance_kobo?: number; pending_phone?: string | null };
const panel = "divide-y divide-brand-border rounded-xl border border-brand-border bg-white px-5";

export default function SettingsPage() {
  const logout = useLogout();
  const verification = useQuery({
    queryKey: ["merchantVerification"], queryFn: getMerchantVerification, retry: false,
  });
  const queryClient = useQueryClient();
  const account = useQuery({
    queryKey: ["currentUser"],
    queryFn: async () => (await apiClient.get<CurrentUser>("/users/me")).data,
    retry: false,
    staleTime: 60000,
  });
  const user = account.data;
  const connection = user?.phone_verified ? "Connected" : user?.phone ? "Unverified" : "Not connected";

  function screen(id: SettingsScreen) {
    switch (id) {
      case "business-profile":
        return <div className={panel}>
          <div className="py-5"><BankDetailsForm key={id} mode="business" /></div>
          <BusinessNicheSection />
        </div>;
      case "bank":
        return <div className={`${panel} py-5`}><BankDetailsForm key={id} mode="bank" /></div>;
      case "logo":
        return <div className={panel}>
          <section className="py-5"><h3 className="mb-3 font-semibold">Business logo</h3><LogoUpload /></section>
          <section className="py-5"><h3 className="mb-3 font-semibold">Landscape storefront cover</h3><StorefrontCoverUpload /></section>
        </div>;
      case "verification":
        return <MerchantVerificationSection />;
      case "online-payments":
        return <>
          <FeaturePreview feature="Online payments" />
          <PaymentsStorefrontSection mode="payments" />
        </>;
      case "team":
        return <TeamManagementSection />;
      case "privacy":
        return <><FeaturePreview feature="AI assistant" /><AIPreferencesSection /><div className="mt-4"><RecordsExportSection /></div></>;
      case "notifications":
        return <div className="space-y-4 rounded-xl bg-white"><DailyRecapPreference /><RetentionPreferences /></div>;
      case "delete-account":
        return <div className={`${panel} space-y-4 py-5 text-sm`}>
          <p>To delete your account and all associated data, contact support. We’ll verify your identity and process your request within 48 hours.</p>
          <p className="text-brand-textMuted">Your records are yours. Before you go, download a copy of everything below.</p>
          <RecordsExportSection />
          <a href="mailto:support@suoops.com?subject=Account Deletion Request" className="inline-flex min-h-11 items-center gap-2 font-semibold text-rose-700 underline">
            <Mail aria-hidden className="h-4 w-4" /> Contact support
          </a>
        </div>;
    }

    if (!user) return account.isError
      ? <div role="alert">Could not load your account. <button onClick={() => account.refetch()} className="min-h-11 underline">Retry</button></div>
      : <p role="status">Loading account…</p>;
    if (id === "security") return (
      <div className={`${panel} text-sm [&>*]:py-4`}>
        <div><h3 className="font-semibold">Sign-in email</h3>
          <p className="mt-1 break-words">{user.email?.replace(/^(.).*@/, "$1•••@") || "Not linked"}</p>
          <p className="mt-2 text-brand-textMuted">Never share a sign-in or payout confirmation code, even with support.</p>
        </div>
        <a className="block font-medium" href="#whatsapp">WhatsApp verification · {connection}</a>
        <a className="block font-medium" href="/dashboard/support">Report unfamiliar activity</a>
        <button className="w-full text-left font-medium text-rose-700" type="button" onClick={logout}>Sign out on this device</button>
      </div>
    );
    if (id === "whatsapp") return (
      <div className={panel}>
        <p className="py-4 text-sm font-semibold">{connection}</p>
        <div className="py-5">
          <PhoneNumberSection
            currentPhone={user.phone_verified && user.phone ? user.phone : null}
            pendingPhone={user.pending_phone || (!user.phone_verified && user.phone ? user.phone : undefined)}
            onPhoneVerified={() => { void queryClient.invalidateQueries({ queryKey: ["currentUser"] }); }}
          />
        </div>
      </div>
    );
    return <div className={panel}><ProfileSection currentName={user.name} email={user.email} /></div>;
  }

  return (
    <SettingsNavigation summaries={{
      profile: user?.name || user?.email?.replace(/^(.).*@/, "$1•••@"),
      "business-profile": verification.data?.profile_business,
      whatsapp: user && connection,
      bank: "Invoice details & payouts",
      verification: verification.data ? verificationSummary(verification.data) : "View checks & limits",
    }}>
      {screen}
    </SettingsNavigation>
  );
}
