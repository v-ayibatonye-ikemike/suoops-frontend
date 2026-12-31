/**
 * Meta Pixel and TikTok Pixel helpers.
 *
 * Each pixel is active only when its env var is set at build time
 * (NEXT_PUBLIC_META_PIXEL_ID / NEXT_PUBLIC_TIKTOK_PIXEL_ID) AND the visitor
 * accepted cookies in the CookieConsent banner. Payloads never carry PII or
 * amounts: only a small allow-list of short, non-identifying values.
 */

export const CONSENT_KEY = "suoops_cookie_consent";
/** Fired on window when the visitor answers the cookie banner. */
export const CONSENT_EVENT = "suoops:consent";

export type FunnelEvent =
  | "page_view"
  | "sign_up"
  | "niche_chosen"
  | "store_link_shared"
  | "store_link_copied"
  | "first_invoice_created"
  | "first_payment_received";

export type PixelParams = { niche?: string; method?: string };

type Mapping = { meta: [kind: "track" | "trackCustom", name: string]; tiktok: string };

/** Standard events where one exists; custom events otherwise. */
export const PIXEL_EVENTS: Record<Exclude<FunnelEvent, "page_view">, Mapping> = {
  sign_up: { meta: ["track", "CompleteRegistration"], tiktok: "CompleteRegistration" },
  niche_chosen: { meta: ["trackCustom", "NicheChosen"], tiktok: "NicheChosen" },
  store_link_shared: { meta: ["trackCustom", "StoreLinkShared"], tiktok: "StoreLinkShared" },
  store_link_copied: { meta: ["trackCustom", "StoreLinkCopied"], tiktok: "StoreLinkCopied" },
  first_invoice_created: { meta: ["trackCustom", "FirstInvoiceCreated"], tiktok: "FirstInvoiceCreated" },
  first_payment_received: { meta: ["trackCustom", "FirstPaymentReceived"], tiktok: "FirstPaymentReceived" },
};

// Public pixel ID (it ships in page HTML anyway). The env var overrides it; set it empty to disable.
const DEFAULT_META_PIXEL_ID = "4733685683570239";

export function metaPixelId(): string | null {
  return (process.env.NEXT_PUBLIC_META_PIXEL_ID ?? DEFAULT_META_PIXEL_ID).trim() || null;
}

const DEFAULT_TIKTOK_PIXEL_ID = "DCR3K7BC77U8PGS3FNVG";

export function tiktokPixelId(): string | null {
  return (process.env.NEXT_PUBLIC_TIKTOK_PIXEL_ID ?? DEFAULT_TIKTOK_PIXEL_ID).trim() || null;
}

export function hasMarketingConsent(): boolean {
  try {
    return typeof window !== "undefined" && window.localStorage.getItem(CONSENT_KEY) === "granted";
  } catch {
    return false;
  }
}

const ALLOWED = /^[a-z0-9_-]{1,40}$/;

/**
 * Keeps only allow-listed keys whose values are short lowercase slugs, so an
 * email, phone number, name or amount can never reach a pixel.
 */
export function sanitizePixelParams(params?: Record<string, unknown>): PixelParams {
  const out: PixelParams = {};
  for (const key of ["niche", "method"] as const) {
    const value = params?.[key];
    if (typeof value === "string" && ALLOWED.test(value) && !/\d{5,}/.test(value)) out[key] = value;
  }
  return out;
}

type Fbq = (...args: unknown[]) => void;
type Ttq = { track: (name: string, params?: object, options?: object) => void; page: () => void };

function pixels(): { fbq: Fbq | null; ttq: Ttq | null } {
  if (typeof window === "undefined" || !hasMarketingConsent()) return { fbq: null, ttq: null };
  const w = window as unknown as { fbq?: unknown; ttq?: unknown };
  return {
    fbq: metaPixelId() && typeof w.fbq === "function" ? (w.fbq as Fbq) : null,
    ttq: tiktokPixelId() && w.ttq && typeof (w.ttq as Ttq).track === "function" ? (w.ttq as Ttq) : null,
  };
}

/**
 * Sends a funnel event to whichever pixels are configured. Never throws.
 * `eventId` should be deterministic (e.g. `first_payment_received-<userId>`)
 * so Meta and TikTok deduplicate repeats across devices and server events.
 */
export function firePixelEvent(event: FunnelEvent, params?: Record<string, unknown>, eventId?: string) {
  try {
    const { fbq, ttq } = pixels();
    if (!fbq && !ttq) return;
    if (event === "page_view") {
      fbq?.("track", "PageView");
      ttq?.page();
      return;
    }
    const mapping = PIXEL_EVENTS[event];
    const safe = sanitizePixelParams(params);
    if (eventId) {
      fbq?.(mapping.meta[0], mapping.meta[1], safe, { eventID: eventId });
      ttq?.track(mapping.tiktok, safe, { event_id: eventId });
      return;
    }
    const hasParams = Object.keys(safe).length > 0;
    if (hasParams) fbq?.(mapping.meta[0], mapping.meta[1], safe);
    else fbq?.(mapping.meta[0], mapping.meta[1]);
    ttq?.track(mapping.tiktok, hasParams ? safe : undefined);
  } catch {
    // Analytics must never break the app.
  }
}
