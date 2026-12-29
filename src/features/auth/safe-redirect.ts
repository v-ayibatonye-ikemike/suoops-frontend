const FALLBACK_BASE = "https://suoops.com";

// Backslashes and control characters (raw or percent-encoded) let browsers
// reinterpret "/\evil.com" or "/%09/evil.com" as protocol-relative URLs.
const UNSAFE_RAW = /[\\\u0000-\u001f\u007f]/;
const UNSAFE_ENCODED = /%(?:5c|[01][0-9a-f]|7f)/i;

export function getSafeRedirectPath(value: string | null | undefined, fallback = "/dashboard"): string {
  if (!value || !value.startsWith("/") || value.startsWith("//")) return fallback;
  if (UNSAFE_RAW.test(value) || UNSAFE_ENCODED.test(value)) return fallback;

  const origin = typeof window !== "undefined" && window.location?.origin && window.location.origin !== "null"
    ? window.location.origin
    : FALLBACK_BASE;

  let url: URL;
  try {
    url = new URL(value, origin);
  } catch {
    return fallback;
  }
  if (url.origin !== origin || url.pathname.startsWith("//")) return fallback;
  return `${url.pathname}${url.search}${url.hash}`;
}
