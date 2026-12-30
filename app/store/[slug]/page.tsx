import type { Metadata } from "next";
import { FeaturePreview } from "@/components/feature-preview";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PoweredByLink } from "@/components/powered-by-link";

import { getConfig } from "@/lib/config";
import { MerchantBadge, type MerchantTier } from "@/components/merchant-badge";
import { StoreCatalog } from "@/features/storefront/store-catalog";
import type { BookingPolicy } from "@/api/appointments";
import { ShareStore } from "@/features/storefront/share-store";
import { StoreReviews } from "@/features/storefront/store-reviews";
import { BuyerProtectionNotice } from "@/features/storefront/buyer-protection-notice";
import { ConfirmReceipt } from "@/features/storefront/confirm-receipt";
import { BuyerMessages } from "@/features/storefront/order-messages";
import { StoreLinkHub, type StoreLinks } from "@/features/storefront/store-link-hub";
import { getNiche } from "@/features/business-niche/niches";
import type { PublicStayInfo } from "@/features/stays/types";

type StoreProduct = {
  id: number;
  name: string;
  description: string | null;
  price: number | null;
  unit: string | null;
  image_url: string | null;
  in_stock: boolean;
  category: string | null;
  fulfilment_type?: "physical" | "service" | "digital" | "stay" | null;
  stay?: PublicStayInfo | null;
};

type Storefront = {
  slug: string;
  business_name: string | null;
  description: string | null;
  logo_url: string | null;
  storefront_cover_url: string | null;
  online_payments_enabled: boolean;
  international_cards_available?: boolean;
  usdt_checkout_available?: boolean;
  crypto_assets?: string[];
  merchant_verified?: boolean;
  merchant_tier?: MerchantTier;
  whatsapp_url: string | null;
  links?: StoreLinks | null;
  announcement: string | null;
  location: {
    address: string | null;
    city: string | null;
    state: string | null;
    maps_url: string | null;
  };
  hours: Record<string, { open: string; close: string }> | null;
  booking_policy?: BookingPolicy | null;
  open_now: boolean;
  open_from: string | null;
  open_to: string | null;
  reviews: { count: number; average: number | null };
  products: StoreProduct[];
  /** The owner's business niche, or null until chosen. */
  business_niche?: string | null;
  // Present only when the slug exists but the store isn't live (owner hasn't
  // enabled it yet, or it's under moderation). Other fields may be absent.
  offline?: boolean;
  offline_reason?: "disabled" | "suspended" | "delisted";
};

type RouteProps = { params: Promise<{ slug: string }> };

function ReportMerchant({ slug }: { slug: string }) {
  const subject = encodeURIComponent(`Report merchant: ${slug}`);
  const body = encodeURIComponent(`Store: https://suoops.com/store/${slug}\n\nSuspicious activity observed:\n`);
  return (
    <a href={`mailto:support@suoops.com?subject=${subject}&body=${body}`}
       className="mt-3 block text-center text-sm font-semibold text-brand-jade underline">
      Report merchant
    </a>
  );
}

async function fetchStore(slug: string, apiBaseUrl: string): Promise<Storefront | null> {
  const res = await fetch(`${apiBaseUrl}/public/store/${encodeURIComponent(slug)}`, {
    // Do not reuse an old verification badge after a profile change.
    cache: "no-store",
    headers: { "Content-Type": "application/json" },
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error("Unable to load storefront. Please try again later.");
  return (await res.json()) as Storefront;
}

export async function generateMetadata({ params }: RouteProps): Promise<Metadata> {
  const { slug } = await params;
  const { apiBaseUrl } = getConfig();
  try {
    const store = await fetchStore(slug, apiBaseUrl);
    if (!store) return { title: "Store Not Found — SuoOps" };
    const name = store.business_name || "Store";
    if (store.offline) return { title: `${name} — currently offline · SuoOps` };
    const base = store.description || `Browse ${name}'s products and services.`;
    const title = store.online_payments_enabled ? `${name} — Shop safely on SuoOps` : name;
    const description = store.online_payments_enabled
      ? `${base} Eligible orders include SuoOps payment protection through delivery.`
      : store.products.length ? `${base} Choose your items and request an invoice.` : store.description || name;
    return {
      title: { absolute: title },
      ...(store.logo_url && { icons: { icon: store.logo_url, apple: store.logo_url } }),
      description,
      manifest: `/store/${slug}/manifest.webmanifest`,
      alternates: { canonical: `/store/${slug}` },
      openGraph: {
        title,
        description,
        siteName: store.online_payments_enabled ? "SuoOps" : name,
        type: "website",
        url: `https://suoops.com/store/${slug}`,
      },
      twitter: {
        card: "summary_large_image",
        title,
        description,
      },
    };
  } catch {
    return { title: "Store — SuoOps" };
  }
}

export default async function StorePage({ params }: RouteProps) {
  const { slug } = await params;
  const { apiBaseUrl } = getConfig();
  const store = await fetchStore(slug, apiBaseUrl);
  if (!store) notFound();

  // Slug exists but the store isn't live — show a friendly "offline" screen
  // instead of a dead 404 (e.g. owner shared the link before enabling it).
  if (store.offline) {
    const offName = store.business_name || "This store";
    const offInitial = offName[0]?.toUpperCase() ?? "S";
    const offMsg =
      store.offline_reason === "suspended"
        ? "This store is temporarily unavailable while under review."
        : store.offline_reason === "delisted"
          ? "This store is no longer available."
          : "This store is currently offline.";
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-b from-slate-50 to-slate-100 px-6 text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-brand-evergreen text-2xl font-bold text-white shadow-lg">
          {offInitial}
        </div>
        <h1 className="mt-5 text-xl font-bold text-slate-800">{offName}</h1>
        <p className="mt-2 max-w-sm text-sm text-slate-500">{offMsg}</p>
        <p className="mt-1 max-w-sm text-xs text-slate-400">
          New orders are unavailable. Existing buyers can still access their order using their release code.
        </p>
        <ConfirmReceipt slug={slug} />
        <ReportMerchant slug={slug} />
        <div className="mt-3"><BuyerMessages slug={slug} /></div>
        <a href="mailto:support@suoops.com" className="mt-3 text-sm font-semibold text-brand-jade underline">
          Contact SuoOps about an existing order
        </a>
        <Link
          href="/"
          className="mt-6 rounded-full bg-brand-evergreen px-5 py-2 text-sm font-medium text-white transition hover:opacity-90"
        >
          Discover other stores
        </Link>
      </div>
    );
  }

  const name = store.business_name || "Store";
  const initial = name[0]?.toUpperCase() ?? "S";
  const online = store.online_payments_enabled;
  const cover = store.storefront_cover_url;

  return (
    <div className={online ? "min-h-screen bg-gradient-to-b from-slate-50 to-slate-100" : "min-h-screen bg-white [--color-brand-evergreen:#171717] [--color-brand-jade:#334155]"}>
      <header className={`relative flex flex-col justify-end overflow-hidden px-4 pb-5 ${
        online || cover ? "min-h-[220px] bg-brand-evergreen pt-14 text-white sm:min-h-[280px]" : "border-b border-slate-100 pt-7 text-slate-950"
      }`}>
        {store.storefront_cover_url && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={store.storefront_cover_url}
            alt=""
            className="absolute inset-0 h-full w-full object-cover"
          />
        )}
        <div className={`absolute inset-0 ${store.storefront_cover_url ? "bg-gradient-to-b from-black/45 to-black/90" : "bg-transparent"}`} />
        <div className="relative mx-auto flex w-full max-w-5xl items-start gap-4">
          {store.logo_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={store.logo_url}
              alt={name}
              className="h-16 w-16 shrink-0 rounded-2xl bg-white object-contain shadow-lg sm:h-20 sm:w-20"
            />
          ) : (
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-white text-2xl font-bold text-brand-evergreen">
              {initial}
            </div>
          )}
          <div className="min-w-0 break-words">
            <h1 className="text-2xl font-bold sm:text-3xl">{name}</h1>
            {online && <MerchantBadge tier={store.merchant_tier} legacyBusiness={store.merchant_verified} />}
            {store.description && (
              <p className="mt-1 text-sm opacity-90">{store.description}</p>
            )}
            {online && <div className="mt-1 flex flex-wrap items-center gap-2">
              {store.hours && (
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                    store.open_now
                      ? "bg-emerald-400/20 text-emerald-200"
                      : "bg-white/10 text-emerald-100"
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${store.open_now ? "bg-emerald-300" : "bg-slate-300"}`}
                  />
                  {store.open_now
                    ? `Open${store.open_to ? ` · closes ${store.open_to}` : ""}`
                    : "Closed"}
                </span>
              )}
              {store.reviews.count > 0 && (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-200">
                  ★ {store.reviews.average} ({store.reviews.count})
                </span>
              )}
            </div>}
            {online && (
              <p className="mt-2 text-xs text-emerald-100">
                <Link href="/register?utm_source=store&utm_medium=powered_by" className="hover:text-white hover:underline">
                  Powered by SuoOps
                </Link>
              </p>
            )}
          </div>
        </div>
        {online && <div className="relative mx-auto mt-3 flex w-full max-w-5xl flex-wrap items-center justify-between gap-x-4 text-white">
          <ShareStore title={name} url={`https://suoops.com/store/${encodeURIComponent(store.slug)}`} />
        {store.location.address && store.location.maps_url && (
            <a
              href={store.location.maps_url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center gap-1.5 text-sm text-emerald-100 hover:text-white"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-3.5 w-3.5">
                <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0Z" />
                <circle cx="12" cy="10" r="3" />
              </svg>
              {store.location.address} · Get directions
            </a>
        )}
          {store.location.address && !store.location.maps_url && <span className="break-words text-sm">{store.location.address}</span>}
        </div>}
      </header>

      <main className="mx-auto max-w-5xl px-4 py-6">
        <StoreLinkHub
          storeName={name}
          links={store.links}
          whatsappUrl={store.whatsapp_url}
          hasProducts={store.products.length > 0}
          hasServices={store.products.some((p) => p.fulfilment_type === "service")}
          primaryCta={getNiche(store.business_niche)?.storefrontCta}
        />
        {store.online_payments_enabled && <>
        <FeaturePreview feature="Storefront, online payments and delivery" />
        <details className="mb-4 rounded-xl bg-white px-4">
          <summary className="cursor-pointer py-3 text-sm font-semibold text-brand-evergreen">Buyer protection · How online payments are held</summary>
          <BuyerProtectionNotice className="mb-4" />
        </details>
        </>}
        {store.announcement && (
          <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-900">
            {store.announcement}
          </div>
        )}
        {!online && !store.products.length ? (
          <div className="mx-auto max-w-md px-4 py-10 text-center">
            <h2 className="text-lg font-semibold">No items available yet</h2>
            <p className="mt-2 text-sm text-slate-600">Check back soon for products and services from {name}.</p>
            {store.whatsapp_url && <a href={store.whatsapp_url} className="mt-5 inline-flex min-h-11 items-center rounded-full bg-slate-900 px-5 text-sm font-semibold text-white">Contact {name} on WhatsApp</a>}
          </div>
        ) : store.products.length === 0 ? (
          <div className="rounded-2xl bg-white px-6 py-12 text-center shadow-sm">
            <h2 className="mb-2 text-lg font-semibold">No products listed yet</h2>
            <p className="text-sm text-slate-500">
              This store hasn&apos;t listed any products yet. Check back soon.
            </p>
            <Link href="/stores" className="mt-4 inline-flex min-h-11 items-center font-semibold text-brand-jadeText underline">Explore other stores</Link>
          </div>
        ) : (
          <div id="products" className="scroll-mt-4">
          <StoreCatalog
            slug={store.slug}
            storeName={name}
            products={store.products}
            onlinePaymentsEnabled={store.online_payments_enabled}
            merchantVerified={store.merchant_verified === true}
            internationalCardsAvailable={store.international_cards_available ?? false}
            usdtCheckoutAvailable={store.usdt_checkout_available === true}
            cryptoAssets={store.crypto_assets}
            hours={store.hours}
            bookingPolicy={store.booking_policy}
          />
          </div>
        )}
        {online ? <>
          <ConfirmReceipt slug={store.slug} />
          <div className="mt-2"><BuyerMessages slug={store.slug} /></div>
          <ReportMerchant slug={store.slug} />
          <StoreReviews slug={store.slug} summary={store.reviews} />
        </> : <details className="mt-6 text-center text-xs text-slate-500">
          <summary className="cursor-pointer py-3">Store support</summary>
          <ReportMerchant slug={store.slug} />
        </details>}
      </main>
      <footer className="mx-auto max-w-5xl px-4 pb-8">
        <PoweredByLink surface="store" />
      </footer>
    </div>
  );
}
