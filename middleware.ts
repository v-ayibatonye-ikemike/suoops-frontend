import { NextResponse, type NextRequest } from "next/server";

/**
 * Security headers middleware.
 *
 * Adds CSP, HSTS, X-Frame-Options, and other hardening headers
 * to every response served by the Next.js application.
 */
export function middleware(request: NextRequest) {
  const response = NextResponse.next();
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
  // group orders, team invites) never send their path or token.
  headers.set("Referrer-Policy", /^\/(?:(?:pdf|track|ride|ticket|group)\/|team\/accept(?:\/|$))/.test(request.nextUrl.pathname)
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

  // -- Content Security Policy --
  // Allow self, inline styles (Tailwind), Sentry, YouTube embeds, Google OAuth
  const csp = [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://accounts.google.com https://www.googletagmanager.com https://www.google-analytics.com https://googleads.g.doubleclick.net https://www.googleadservices.com https://static.cloudflareinsights.com",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com",
    "img-src 'self' data: blob: https:",
    "connect-src 'self' https://api.suoops.com https://*.sentry.io https://accounts.google.com https://www.googletagmanager.com https://*.google-analytics.com https://analytics.google.com https://www.google.com https://googleads.g.doubleclick.net https://www.googleadservices.com https://stats.g.doubleclick.net https://ad.doubleclick.net https://pagead2.googlesyndication.com https://cloudflareinsights.com",
    "frame-src https://www.youtube.com https://www.openstreetmap.org https://accounts.google.com https://www.googletagmanager.com https://googleads.g.doubleclick.net",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join("; ");

  headers.set("Content-Security-Policy", csp);

  return response;
}

export const config = {
  // Match all routes except static files, _next, and monitoring (Sentry tunnel)
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.png|apple-icon.png|monitoring).*)"],
};
