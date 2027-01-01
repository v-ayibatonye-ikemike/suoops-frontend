"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

import { CONSENT_EVENT, CONSENT_KEY } from "@/lib/pixels";

const STORAGE_KEY = CONSENT_KEY;
type Choice = "granted" | "denied";

/** Push a Google Consent Mode v2 update to gtag. */
function applyConsent(choice: Choice) {
  const w = window as unknown as { gtag?: (...args: unknown[]) => void; dataLayer?: unknown[] };
  // Queue via dataLayer when gtag.js hasn't initialised yet so the choice isn't lost.
  const gtag = typeof w.gtag === "function"
    ? w.gtag
    : function queue() {
        // eslint-disable-next-line prefer-rest-params
        (w.dataLayer = w.dataLayer || []).push(arguments);
      };
  gtag("consent", "update", {
    ad_storage: choice,
    ad_user_data: choice,
    ad_personalization: choice,
    analytics_storage: choice,
  });
}

/**
 * Cookie-consent banner wired to Google Consent Mode v2.
 *
 * Analytics and ads storage default to "denied" in app/layout.tsx; Accept
 * grants them (so GA4 and Google Ads conversions start measuring) and Decline
 * keeps them denied. The choice persists in localStorage and is replayed by the
 * layout's inline gtag script and here on return visits.
 */
export function CookieConsent() {
  const [visible, setVisible] = useState(false);
  const pathname = usePathname();
  const isInlinePage = pathname === "/login" || pathname === "/register" || pathname === "/stores";

  useEffect(() => {
    let stored: string | null = null;
    try {
      stored = localStorage.getItem(STORAGE_KEY);
    } catch {
      // localStorage unavailable (e.g. private mode) — fall through to show banner
    }
    if (stored === "granted") {
      applyConsent("granted");
    } else if (stored === "denied") {
      applyConsent("denied");
    } else {
      setVisible(true);
    }
  }, []);

  const choose = (choice: Choice) => {
    try {
      localStorage.setItem(STORAGE_KEY, choice);
    } catch {
      /* ignore persistence failure */
    }
    applyConsent(choice);
    window.dispatchEvent(new Event(CONSENT_EVENT));
    setVisible(false);
  };

  if (!visible) return null;

  return (
    <div
      role="dialog"
      aria-label="Cookie consent"
      className={`${isInlinePage ? "relative p-4 sm:p-6" : "fixed bottom-3 left-3 right-3 sm:right-auto sm:max-w-sm"} z-50`}
    >
      <div className={`flex gap-3 rounded-2xl border border-brand-border bg-white shadow-card-hover ${isInlinePage
        ? "mx-auto max-w-3xl flex-col p-4 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
        : "items-center p-3"}`}>
        <p className={isInlinePage ? "text-sm text-brand-text" : "text-xs text-brand-text"}>
          Cookies help us see which ads bring businesses to SuoOps, so we can keep it affordable. No
          invoice or customer data is shared.{" "}
          <Link href="/privacy" className="font-medium text-brand-teal underline">
            Privacy Policy
          </Link>
        </p>
        <div className="flex shrink-0 gap-2">
          <button
            type="button"
            onClick={() => choose("denied")}
            className="min-h-11 rounded-xl border border-brand-border px-4 py-2 text-sm font-medium text-brand-text transition-colors hover:bg-brand-surface"
          >
            Essential only
          </button>
          <button
            type="button"
            onClick={() => choose("granted")}
            className="min-h-11 rounded-xl bg-brand-jade px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-brand-jadeHover"
          >
            Accept all
          </button>
        </div>
      </div>
    </div>
  );
}
