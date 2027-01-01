import { isNicheKey } from "@/features/business-niche/niches";

/**
 * First-party signup attribution.
 *
 * - UTMs are first-touch: the first campaign that brought the visitor is kept
 *   for 30 days, so a later direct visit does not overwrite it.
 * - A code-shaped ?ref= is kept for 30 days too, so a creator link still
 *   counts if the visitor browses the site before signing up. /register only
 *   prefills it after the backend validates it, and drops it otherwise.
 * - The niche page (/for/<niche>, /demo/<niche>) last visited in this tab is
 *   kept in sessionStorage so /register can preselect it.
 */

export const UTM_KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"] as const;
export type UtmKey = (typeof UTM_KEYS)[number];
export type Utms = Partial<Record<UtmKey, string>>;

export const FIRST_TOUCH_KEY = "suoops_first_touch";
export const REF_KEY = "suoops_ref";
export const LANDING_NICHE_KEY = "suoops_landing_niche";
export const CLICK_IDS_KEY = "suoops_click_ids";
export const ATTRIBUTION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const MAX_LEN = 100;

type Stored<T> = { at: number; value: T };

function local(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

function session(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.sessionStorage;
  } catch {
    return null;
  }
}

function clean(value: string | null | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed.slice(0, MAX_LEN) : null;
}

function readStored<T>(key: string, now: number): T | null {
  const store = local();
  try {
    const raw = store?.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Stored<T>;
    if (typeof parsed?.at !== "number" || now - parsed.at > ATTRIBUTION_TTL_MS || now < parsed.at) {
      store?.removeItem(key);
      return null;
    }
    return parsed.value;
  } catch {
    return null;
  }
}

function writeStored<T>(key: string, value: T, now: number) {
  try {
    local()?.setItem(key, JSON.stringify({ at: now, value } satisfies Stored<T>));
  } catch {
    // Storage full or blocked: attribution is best-effort.
  }
}

/** UTM values present in the given query params. */
export function utmsFromParams(params: Pick<URLSearchParams, "get">): Utms {
  const utms: Utms = {};
  for (const key of UTM_KEYS) {
    const value = clean(params.get(key));
    if (value) utms[key] = value;
  }
  return utms;
}

/** First-touch UTMs, or null if none were captured in the last 30 days. */
export function readFirstTouchUtms(now = Date.now()): Utms | null {
  const value = readStored<Utms>(FIRST_TOUCH_KEY, now);
  return value && Object.keys(value).length ? value : null;
}

const REF_PATTERN = /^[A-Za-z0-9_-]{3,32}$/;

export function readStoredRef(now = Date.now()): string | null {
  const ref = clean(readStored<string>(REF_KEY, now));
  return ref && REF_PATTERN.test(ref) ? ref : null;
}

export function clearStoredRef() {
  try {
    local()?.removeItem(REF_KEY);
  } catch {
    // non-fatal
  }
}

/**
 * Records attribution from the current URL. UTMs are only saved when no
 * unexpired first touch exists; a new code-shaped ?ref= replaces the previous one.
 */
export function captureAttribution(params: Pick<URLSearchParams, "get">, now = Date.now()) {
  const utms = utmsFromParams(params);
  if (Object.keys(utms).length && !readFirstTouchUtms(now)) writeStored(FIRST_TOUCH_KEY, utms, now);
  const ref = clean(params.get("ref"));
  if (ref && REF_PATTERN.test(ref)) writeStored(REF_KEY, ref.toUpperCase(), now);
  // Ad click IDs: the latest click wins, matching how Meta and TikTok attribute.
  const fbclid = clickId(params.get("fbclid"));
  const ttclid = clickId(params.get("ttclid"));
  if (fbclid || ttclid) {
    const prev = readStored<ClickIds>(CLICK_IDS_KEY, now) ?? {};
    writeStored<ClickIds>(CLICK_IDS_KEY, {
      ...prev,
      ...(fbclid ? { fbc: `fb.1.${now}.${fbclid}` } : {}),
      ...(ttclid ? { ttclid } : {}),
    }, now);
  }
}

export type ClickIds = { fbc?: string; ttclid?: string };
export type AdIds = { fbp?: string; fbc?: string; ttp?: string; ttclid?: string };

const CLICK_ID_PATTERN = /^[A-Za-z0-9._~-]{1,200}$/;

function clickId(value: string | null | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed && CLICK_ID_PATTERN.test(trimmed) ? trimmed : null;
}

function cookie(name: string): string | null {
  try {
    const match = document.cookie.split("; ").find((part) => part.startsWith(`${name}=`));
    return clickId(match ? decodeURIComponent(match.slice(name.length + 1)) : null);
  } catch {
    return null;
  }
}

/**
 * Ad click and browser IDs sent with signup so the server can report the signup
 * to Meta and TikTok. Pixel cookies (_fbp, _fbc, _ttp) only exist once the
 * visitor has accepted cookies; click IDs come from the landing URL.
 */
export function signupAdIds(now = Date.now()): AdIds {
  const stored = readStored<ClickIds>(CLICK_IDS_KEY, now) ?? {};
  const ids: AdIds = {
    fbp: cookie("_fbp") ?? undefined,
    fbc: cookie("_fbc") ?? clickId(stored.fbc) ?? undefined,
    ttp: cookie("_ttp") ?? undefined,
    ttclid: clickId(stored.ttclid) ?? undefined,
  };
  return Object.fromEntries(Object.entries(ids).filter(([, v]) => v)) as AdIds;
}

/** A random ID shared by the browser pixel and the server event so the platforms count the signup once. */
export function newSignupEventId(): string {
  try {
    return crypto.randomUUID();
  } catch {
    return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
  }
}

/** UTMs to send with signup: first touch wins, then whatever is in the URL. */
export function signupUtms(params: Pick<URLSearchParams, "get">, now = Date.now()): Utms {
  return readFirstTouchUtms(now) ?? utmsFromParams(params);
}

/**
 * Query params with stored first-touch UTMs filled in where the URL has none,
 * so signup source rules see the same inputs on a direct /register visit.
 * The referral code is not merged: only a code that is actually in the
 * signup form (validated) counts as a referral.
 */
export function withStoredAttribution(params: URLSearchParams, now = Date.now()): URLSearchParams {
  const merged = new URLSearchParams(params);
  const first = readFirstTouchUtms(now);
  if (first && !UTM_KEYS.some((key) => merged.get(key))) {
    for (const [key, value] of Object.entries(first)) if (value) merged.set(key, value);
  }
  return merged;
}

/** The niche key in a /for/<niche> or /demo/<niche> path, if valid. */
export function nicheFromPath(pathname: string | null | undefined): string | null {
  const match = /^\/(?:for|demo)\/([^/?#]+)\/?$/.exec(pathname ?? "");
  const key = match?.[1] ?? null;
  return isNicheKey(key) ? key : null;
}

export function rememberLandingNiche(niche: string | null) {
  if (!isNicheKey(niche)) return;
  try {
    session()?.setItem(LANDING_NICHE_KEY, niche);
  } catch {
    // non-fatal
  }
}

export function readLandingNiche(): string | null {
  try {
    const value = session()?.getItem(LANDING_NICHE_KEY) ?? null;
    return isNicheKey(value) ? value : null;
  } catch {
    return null;
  }
}
