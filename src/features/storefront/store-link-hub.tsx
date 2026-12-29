"use client";

import { useId, useState, type FormEvent } from "react";
import {
  CalendarCheck, Facebook, Globe, Instagram, Link as LinkIcon, MessageCircle, Music2, PackageSearch,
  ShoppingBag, Twitter, Youtube, type LucideIcon,
} from "lucide-react";

export type StoreLinks = {
  instagram?: string;
  tiktok?: string;
  facebook?: string;
  x?: string;
  youtube?: string;
  whatsapp?: string;
  website?: string;
  custom?: { label: string; url: string }[];
};

const SOCIALS: [Exclude<keyof StoreLinks, "custom" | "whatsapp">, string, LucideIcon][] = [
  ["instagram", "Instagram", Instagram],
  ["tiktok", "TikTok", Music2],
  ["facebook", "Facebook", Facebook],
  ["x", "X", Twitter],
  ["youtube", "YouTube", Youtube],
  ["website", "Website", Globe],
];

const TOKEN = /^[A-Za-z0-9_-]{20,64}$/;

/** Turn a pasted tracking link, WhatsApp "TRK-" code or bare token into a /track path. */
export function trackingPath(input: string): string | null {
  const value = input.trim();
  const fromLink = value.match(/\/track\/([A-Za-z0-9_-]{20,64})(?:[/?#]|$)/);
  const fromCode = value.match(/\bTRK-([A-Za-z0-9_-]{20,64})/i);
  const token = fromLink?.[1] ?? fromCode?.[1] ?? (TOKEN.test(value) ? value : null);
  return token ? `/track/${token}` : null;
}

const safe = (url: unknown): url is string => typeof url === "string" && url.startsWith("https://");

const pill = "inline-flex min-h-11 items-center gap-2 rounded-full border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-800 shadow-sm transition hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-jade";

export function StoreLinkHub({ storeName, links, whatsappUrl, hasProducts, hasServices, primaryCta }: {
  storeName: string;
  links?: StoreLinks | null;
  whatsappUrl?: string | null;
  hasProducts: boolean;
  hasServices: boolean;
  /** Main button wording from the business niche (e.g. "Book a time"); defaults to "Order". */
  primaryCta?: string | null;
}) {
  const inputId = useId();
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const chat = safe(links?.whatsapp) ? links.whatsapp : safe(whatsappUrl) ? whatsappUrl : null;
  const socials = SOCIALS.filter(([key]) => safe(links?.[key]));
  const custom = (links?.custom ?? []).filter((item) => item && safe(item.url) && item.label);

  function track(event: FormEvent) {
    event.preventDefault();
    const path = trackingPath(code);
    if (!path) {
      setError("Paste the tracking link we sent you, or a code like TRK-…");
      return;
    }
    setError("");
    window.location.assign(path);
  }

  return (
    <nav aria-label={`${storeName} quick links`} className="mb-5 space-y-3">
      <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
        {hasProducts && (
          <a href="#products" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-brand-evergreen px-4 text-sm font-semibold text-white shadow-sm transition hover:opacity-90">
            <ShoppingBag aria-hidden className="h-4 w-4" /> {primaryCta || "Order"}
          </a>
        )}
        {hasServices && !(primaryCta && /book/i.test(primaryCta)) && (
          <a href="#products" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-brand-jade px-4 text-sm font-semibold text-white shadow-sm transition hover:opacity-90">
            <CalendarCheck aria-hidden className="h-4 w-4" /> Book
          </a>
        )}
        {chat && (
          <a href={chat} target="_blank" rel="noopener noreferrer"
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#25D366] px-4 text-sm font-semibold text-slate-950 shadow-sm transition hover:opacity-90">
            <MessageCircle aria-hidden className="h-4 w-4" /> Chat on WhatsApp
          </a>
        )}
      </div>

      <details className="rounded-xl border border-slate-200 bg-white px-4">
        <summary className="flex min-h-11 cursor-pointer items-center gap-2 text-sm font-semibold text-slate-800">
          <PackageSearch aria-hidden className="h-4 w-4" /> Track my order
        </summary>
        <form onSubmit={track} noValidate className="pb-4">
          <label htmlFor={inputId} className="block text-xs text-slate-600">Tracking link or code</label>
          <div className="mt-1 flex gap-2">
            <input id={inputId} value={code} onChange={(event) => setCode(event.target.value)} maxLength={300}
              autoComplete="off" spellCheck={false} placeholder="TRK-… or https://suoops.com/track/…"
              aria-invalid={Boolean(error)} aria-describedby={error ? `${inputId}-error` : undefined}
              className="min-h-11 min-w-0 flex-1 rounded-lg border border-slate-300 px-3 text-base focus:border-brand-jade focus:outline-none focus:ring-1 focus:ring-brand-jade" />
            <button type="submit" className="min-h-11 shrink-0 rounded-lg bg-brand-evergreen px-4 text-sm font-semibold text-white">Track</button>
          </div>
          {error && <p id={`${inputId}-error`} role="alert" className="mt-2 text-xs text-rose-700">{error}</p>}
        </form>
      </details>

      {(socials.length > 0 || custom.length > 0) && (
        <ul className="flex flex-wrap gap-2" aria-label="Social and contact links">
          {socials.map(([key, label, Icon]) => (
            <li key={key}>
              <a href={links?.[key] as string} target="_blank" rel="noopener noreferrer" className={pill}>
                <Icon aria-hidden className="h-4 w-4" /> {label}
              </a>
            </li>
          ))}
          {custom.map((item, index) => (
            <li key={`${index}-${item.url}`}>
              <a href={item.url} target="_blank" rel="noopener noreferrer" className={pill}>
                <LinkIcon aria-hidden className="h-4 w-4" /> {item.label}
              </a>
            </li>
          ))}
        </ul>
      )}
    </nav>
  );
}
