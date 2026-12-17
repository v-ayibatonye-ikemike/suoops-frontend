import type { Metadata } from "next";
import { FeaturePreview } from "@/components/feature-preview";
import Link from "next/link";
import { ShieldCheck } from "lucide-react";

import { Navigation } from "@/components/landing/layout";
import { getConfig } from "@/lib/config";
import { StoreDirectory } from "@/features/storefront/store-directory";
import { BuyerProtectionNotice } from "@/features/storefront/buyer-protection-notice";
import { directoryPage, fetchStoreDirectory, type StoreDirectoryResult } from "@/features/storefront/store-directory-api";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Shop directory · Preview",
  robots: { index: false, follow: true },
  description: "Storefront preview. Full rollout planned for January 2027.",
};

export default async function StoresDirectoryPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string | string[]; page?: string | string[] }>;
}) {
  const params = await searchParams;
  const initialQuery = (Array.isArray(params.q) ? params.q[0] ?? "" : params.q ?? "").trim();
  const initialPage = directoryPage(Array.isArray(params.page) ? params.page[0] : params.page);
  const { apiBaseUrl } = getConfig();
  let data: StoreDirectoryResult | null = null;
  try {
    data = await fetchStoreDirectory(apiBaseUrl, initialQuery, initialPage);
  } catch (error: unknown) {
    console.error("Initial shop directory request failed", error);
  }
  return (
    <div className="min-h-screen bg-[#f4f8f5]">
      <Navigation />
      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-10 lg:px-8">
        <p className="text-xs font-bold uppercase tracking-widest text-brand-teal">Shops on SuoOps</p>
        <h1 className="mt-3 text-3xl font-bold text-brand-evergreen sm:text-4xl">Shop directory</h1>
        <FeaturePreview feature="Storefront and delivery" />
        <StoreDirectory apiBaseUrl={apiBaseUrl} initialData={data} initialQuery={initialQuery} initialPage={initialPage} />
        <details className="mt-10 rounded-2xl border border-brand-teal/20 bg-white p-4 sm:p-5">
          <summary className="cursor-pointer text-sm font-semibold text-brand-evergreen">
            <ShieldCheck className="mr-2 inline h-5 w-5 align-middle text-brand-teal" aria-hidden />
            Before you order: delivery and buyer protection
          </summary>
          <p className="mt-4 text-sm text-brand-charcoal/80">Protection applies to eligible online orders, not every transaction with a listed shop. Courier availability and prices depend on your order and route.</p>
          <BuyerProtectionNotice className="mt-4" />
          <p className="mt-4 text-sm text-brand-charcoal/80">Read the <Link href="/terms" className="font-semibold text-brand-teal underline">protection terms</Link> before ordering. Refunds follow review and are not automatic.</p>
        </details>
        <footer className="mt-8 flex flex-wrap gap-x-6 gap-y-3 border-t border-brand-teal/15 pt-5 text-sm text-brand-charcoal/80">
          <Link href="/" className="font-semibold text-brand-teal hover:underline">SuoOps home</Link>
          <a href="https://support.suoops.com" className="font-semibold text-brand-teal hover:underline">Get help</a>
          <Link href="/privacy" className="hover:underline">Privacy</Link>
          <Link href="/terms" className="hover:underline">Terms</Link>
        </footer>
      </main>
    </div>
  );
}
