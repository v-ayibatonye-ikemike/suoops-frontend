import { NextResponse, type NextRequest } from "next/server";

const SCRIPT_HOSTS = [
  "https://accounts.google.com",
  "https://www.googletagmanager.com",
  "https://www.google-analytics.com",
  "https://googleads.g.doubleclick.net",
  "https://www.googleadservices.com",
  "https://static.cloudflareinsights.com",
];

/**
 * Builds the nonce-based Content-Security-Policy.
 *
 * Modern (CSP3) browsers only run scripts that carry the per-request nonce, plus
 * scripts those scripts load ('strict-dynamic'); host allow-lists, https: and
 * 'unsafe-inline' are then ignored and only act as fallbacks for CSP2 browsers.
 * Styles keep 'unsafe-inline' (Tailwind/next/font/React inline styles) since
 * style injection is far lower risk than script injection.
 */
export function buildCsp(nonce: string, isDev = process.env.NODE_ENV === "development") {
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic' ${SCRIPT_HOSTS.join(" ")} 'unsafe-inline' https:${isDev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com",
    "img-src 'self' data: blob: https:",
    "connect-src 'self' https://api.suoops.com https://*.sentry.io https://accounts.google.com https://www.googletagmanager.com https://*.google-analytics.com https://analytics.google.com https://www.google.com https://googleads.g.doubleclick.net https://www.googleadservices.com https://stats.g.doubleclick.net https://ad.doubleclick.net https://pagead2.googlesyndication.com https://cloudflareinsights.com https://www.facebook.com https://connect.facebook.net https://analytics.tiktok.com https://analytics-ipv6.tiktokw.us",
    "frame-src https://www.youtube.com https://www.openstreetmap.org https://accounts.google.com https://www.googletagmanager.com https://googleads.g.doubleclick.net",
    // Sentry Session Replay compresses in a blob: worker.
    "worker-src 'self' blob:",
    "object-src 'none'",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join("; ");
}

/**
 * Security headers middleware.
 *
 * Adds CSP, HSTS, X-Frame-Options, and other hardening headers
 * to every response served by the Next.js application.
 */
export function middleware(request: NextRequest) {
  const nonce = btoa(crypto.randomUUID());
  const csp = buildCsp(nonce);

  // Next.js reads the CSP request header to stamp the nonce on its own
  // bootstrap scripts; app/layout.tsx reads x-nonce for our scripts.
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", csp);

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  const headers = response.headers;

  // -- HSTS --
  headers.set(
    "Strict-Transport-Security",
    "max-age=63072000; includeSubDomains; preload"
  );

  // -- Prevent clickjacking --
  headers.set("X-Frame-Options", "DENY");

  // -- Prevent MIME-sniffing --
  headers.set("X-Content-Type-Options", "nosniff");

  // -- Referrer policy --
  // Private capability links (PDF shares, order tracking, rider pages, tickets,
  // group orders, team invites, job status and quote links) never send their path or token.
  headers.set("Referrer-Policy", /^\/(?:(?:pdf|track|ride|ticket|group|job|quote)\/|team\/accept(?:\/|$))/.test(request.nextUrl.pathname)
    ? "no-referrer"
    : "strict-origin-when-cross-origin");

  // -- Restrict browser features --
  // geolocation is allowed for our own pages (self) — the storefront checkout uses
  // it for buyer-protection location capture and the rider page shares delivery
  // location. The camera is allowed only on the event check-in pages (QR
  // scanning); microphone stays blocked everywhere.
  // Links into check-in use full page loads so this document header applies.
  const camera = /^\/dashboard\/storefront\/tickets\/\d+\/?$/.test(request.nextUrl.pathname) ? "(self)" : "()";
  headers.set(
    "Permissions-Policy",
    `camera=${camera}, microphone=(), geolocation=(self), interest-cohort=()`
  );

  // -- Content Security Policy (nonce-based, see buildCsp) --
  headers.set("Content-Security-Policy", csp);

  // Stop Cloudflare rewriting HTML (Email Obfuscation, Rocket Loader): the
  // scripts it injects carry no nonce, so the CSP blocks them and the rewritten
  // markup breaks React hydration.
  if (request.headers.get("accept")?.includes("text/html")) {
    headers.set("Cache-Control", "private, no-cache, no-store, max-age=0, must-revalidate, no-transform");
  }

  return response;
}

export const config = {
  // Match all routes except static files, _next, and monitoring (Sentry tunnel)
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.png|apple-icon.png|monitoring).*)"],
};
