/**
 * Helpers for firing GA4 analytics events via gtag.
 *
 * The gtag snippet is loaded globally in app/layout.tsx with the GA4
 * measurement ID G-DB7HG9NZNN and the Google Ads ID AW-17976378572. GA4
 * events fire automatically; Google Ads conversions fire when the matching
 * conversion label env var is set (see GADS_* below). Mark the GA4 events
 * (sign_up, first_invoice_created, purchase and the feature adoption events
 * below) as "key events" in the GA4 UI. first_invoice_created is the
 * quality-lead signal for Google Ads bidding.
 *
 * Production route: GA4 is linked to Google Ads and sign_up /
 * first_invoice_created are imported as GA4 conversions, so the GADS_* label
 * env vars are optional (setting them would double-count the same action).
 *
 * Funnel events (sign_up, niche_chosen, store_link_shared/copied,
 * first_invoice_created, first_payment_received) are also mirrored to the
 * Meta and TikTok pixels when configured; see src/lib/pixels.ts.
 */

import { firePixelEvent } from "./pixels";

/**
 * Google Ads account ID for conversion tracking (matches app/layout.tsx).
 * Conversion labels come from the conversion actions you create in Google
 * Ads; set them as frontend build environment variables so no code change is needed when they
 * change. A conversion fires only when its label is present.
 */
const GADS_ID = "AW-17976378572";
const GADS_SIGNUP_LABEL = process.env.NEXT_PUBLIC_GADS_SIGNUP_LABEL;
const GADS_PURCHASE_LABEL = process.env.NEXT_PUBLIC_GADS_PURCHASE_LABEL;
const GADS_INVOICE_LABEL = process.env.NEXT_PUBLIC_GADS_INVOICE_LABEL;
const GADS_FIRST_INVOICE_LABEL = process.env.NEXT_PUBLIC_GADS_FIRST_INVOICE_LABEL;

type GtagFn = (...args: unknown[]) => void;

/**
 * Returns gtag, or — if the gtag snippet hasn't run yet — the standard
 * dataLayer queue stub, so events fired early (e.g. sign_up right after OTP)
 * are replayed by gtag.js once it loads instead of being dropped.
 */
function getGtag(): GtagFn | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { gtag?: unknown; dataLayer?: unknown[] };
  if (typeof w.gtag === "function") return w.gtag as GtagFn;
  const dataLayer = (w.dataLayer = w.dataLayer || []);
  return function gtag() {
    // gtag.js only processes Arguments objects, not plain arrays.
    // eslint-disable-next-line prefer-rest-params
    dataLayer.push(arguments);
  };
}

/** Fire a Google Ads conversion for the given label (no-op if unset). */
function trackAdsConversion(
  label: string | undefined,
  params: Record<string, unknown> = {},
) {
  if (!label) return;
  getGtag()?.("event", "conversion", {
    send_to: `${GADS_ID}/${label}`,
    ...params,
  });
}

/**
 * Signup completed (OTP verified, account created). GA4 recommended event.
 * `eventId` matches the server-side Meta/TikTok signup event so it counts once.
 */
export function trackSignupConversion(eventId?: string | null) {
  getGtag()?.("event", "sign_up");
  trackAdsConversion(GADS_SIGNUP_LABEL);
  firePixelEvent("sign_up", undefined, eventId ? `sign_up-${eventId}` : undefined);
}

/** Any invoice created — engagement micro-conversion. */
export function trackInvoiceCreated() {
  getGtag()?.("event", "invoice_created");
  trackAdsConversion(GADS_INVOICE_LABEL);
}

/**
 * Business created its first revenue invoice — the activation event that
 * separates quality leads from sign-ups. The invoice id is sent as
 * transaction_id so Google Ads counts it at most once.
 */
export function trackFirstInvoiceCreated(invoiceId: string | number) {
  const params = { transaction_id: `first-invoice-${invoiceId}` };
  getGtag()?.("event", "first_invoice_created", params);
  trackAdsConversion(GADS_FIRST_INVOICE_LABEL, params);
  firePixelEvent("first_invoice_created", undefined, `first_invoice_created-${invoiceId}`);
}

/** Business type picked (welcome, dashboard card, settings or a niche deep link). */
export function trackNicheChosen(niche: string) {
  getGtag()?.("event", "niche_chosen", { niche });
  firePixelEvent("niche_chosen", { niche });
}

export type StoreLinkShareMethod = "copy" | "share" | "whatsapp";

/** Store link copied or shared from the dashboard. */
export function trackStoreLinkShared(method: StoreLinkShareMethod) {
  const event = method === "copy" ? "store_link_copied" : "store_link_shared";
  getGtag()?.("event", event, { method });
  firePixelEvent(event, { method });
}

/**
 * First customer payment confirmed — the activation milestone. Sent without
 * an amount; transaction_id makes GA4 count it once per business.
 */
export function trackFirstPaymentReceived(userId: string | number) {
  getGtag()?.("event", "first_payment_received", { transaction_id: `first-payment-${userId}` });
  firePixelEvent("first_payment_received", undefined, `first_payment_received-${userId}`);
}

/**
 * Feature adoption events — import each as a secondary Google Ads conversion
 * so we can see which feature ad-sourced businesses actually use.
 */
export function trackStorefrontEnabled() {
  getGtag()?.("event", "storefront_enabled");
}

/** Storefront order sent out (courier booked or manual dispatch) or service delivered. */
export function trackStorefrontOrderFulfilled(invoiceId: string | null) {
  if (!invoiceId) return;
  getGtag()?.("event", "storefront_order_fulfilled", {
    transaction_id: `order-${invoiceId}`,
  });
}

export function trackTaxProfileSaved() {
  getGtag()?.("event", "tax_profile_saved");
}

/** Sales rep / team member invited. */
export function trackTeamMemberInvited() {
  getGtag()?.("event", "team_member_invited");
}

/** Subscription or invoice pack purchase completed (Paystack success). */
export function trackPurchaseConversion(
  value?: number,
  currency = "NGN",
  transactionId?: string,
) {
  const params: Record<string, unknown> = {
    value: value ?? 1.0,
    currency,
  };
  if (transactionId) params.transaction_id = transactionId;
  getGtag()?.("event", "purchase", params);
  trackAdsConversion(GADS_PURCHASE_LABEL, params);
}

export type NextStepEvent = "next_step_shown" | "next_step_clicked" | "next_step_dismissed";

/** "What's next" suggestion analytics. Safe when gtag has not loaded (queues on dataLayer). */
export function trackNextStep(
  event: NextStepEvent,
  params: { suggestion_id: string; trigger: string; dismiss_type?: "snooze" | "never" },
) {
  getGtag()?.("event", event, params);
}

/** Landing page events. Never throw: a broken tag must not break the page. */
function trackLanding(event: string, params: Record<string, string>) {
  try {
    getGtag()?.("event", event, params);
  } catch {
    // ignore
  }
}

/** A homepage or /for page signup / demo button was clicked. */
export function trackHeroCtaClick(cta: "register" | "demo", niche?: string | null) {
  trackLanding("hero_cta_click", niche ? { cta, niche } : { cta });
}

/** A niche tab in the homepage phone mockup was chosen. */
export function trackNicheTabChange(niche: string) {
  trackLanding("niche_tab_change", { niche });
}

/** A "What do you run?" tile was clicked. */
export function trackNicheTileClick(niche: string) {
  trackLanding("niche_tile_click", { niche });
}

/** A /demo/<niche> store was viewed. */
export function trackDemoStoreView(niche: string) {
  trackLanding("demo_store_view", { niche });
}
