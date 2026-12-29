"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";

import { SUOOPS_BOT_LINK } from "@/features/dashboard/whatsapp-quick-create";

import { resolveHref, type FeatureUsage, type Suggestion, type TriggerContext } from "./registry";

export type SuggestionAction = "click" | "snooze" | "never";

const ctaClass =
  "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg bg-brand-jade px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-jadeHover";
const quietClass =
  "inline-flex min-h-11 items-center px-2 text-sm font-semibold text-brand-textMuted underline-offset-2 hover:text-brand-text hover:underline";

/** Where the primary button goes. WhatsApp suggestions open the chat once the number is verified. */
export function suggestionTarget(suggestion: Suggestion, usage: FeatureUsage | undefined, ctx: TriggerContext = {}) {
  if (suggestion.action === "whatsapp") {
    return usage?.whatsapp_connected
      ? { href: SUOOPS_BOT_LINK, external: true, label: suggestion.ctaLabel }
      : { href: "/dashboard/settings#whatsapp", external: false, label: "Connect WhatsApp" };
  }
  const href = resolveHref(suggestion, ctx);
  return href ? { href, external: Boolean(suggestion.external), label: suggestion.ctaLabel } : null;
}

export function SuggestionActions({
  suggestion,
  usage,
  ctx,
  onAction,
}: {
  suggestion: Suggestion;
  usage: FeatureUsage | undefined;
  ctx?: TriggerContext;
  onAction: (action: SuggestionAction) => void;
}) {
  const target = suggestionTarget(suggestion, usage, ctx);
  const label = target?.label ?? "Show me";
  return (
    <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1">
      {target && (target.external ? (
        <a href={target.href} target="_blank" rel="noopener noreferrer" className={ctaClass} onClick={() => onAction("click")}>
          {label}
          <ArrowRight className="h-4 w-4" aria-hidden />
        </a>
      ) : (
        <Link href={target.href} className={ctaClass} onClick={() => onAction("click")}>
          {label}
          <ArrowRight className="h-4 w-4" aria-hidden />
        </Link>
      ))}
      <button type="button" className={quietClass} onClick={() => onAction("snooze")}>
        Not now
      </button>
      <button type="button" className={quietClass} onClick={() => onAction("never")}>
        Don&apos;t suggest this
      </button>
    </div>
  );
}
