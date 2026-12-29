"use client";

import { cn } from "@/lib/utils";

import { NICHES } from "./niches";

interface NichePickerProps {
  value: string | null;
  onChange: (key: string) => void;
  suggested?: string | null;
  tone?: "light" | "dark";
  label?: string;
  disabled?: boolean;
}

/** One-tap list of business types. Mobile first: two columns of large buttons. */
export function NichePicker({ value, onChange, suggested, tone = "light", label = "Business type", disabled }: NichePickerProps) {
  const dark = tone === "dark";
  return (
    <div role="radiogroup" aria-label={label} className="grid grid-cols-1 gap-2 min-[360px]:grid-cols-2">
      {NICHES.map(({ key, label: name, description, icon: Icon }) => {
        const selected = value === key;
        return (
          <button
            key={key}
            type="button"
            role="radio"
            aria-checked={selected}
            disabled={disabled}
            onClick={() => onChange(key)}
            className={cn(
              "flex min-h-14 items-start gap-3 rounded-xl border-2 p-3 text-left transition disabled:opacity-60",
              dark
                ? selected ? "border-brand-chartreuse bg-white/20 text-white" : "border-white/20 bg-white/5 text-white hover:bg-white/10"
                : selected ? "border-brand-jade bg-emerald-50 text-brand-text" : "border-brand-border bg-white text-brand-text hover:border-brand-jade/40",
            )}
          >
            <Icon aria-hidden className={cn("mt-0.5 h-5 w-5 shrink-0", dark ? "text-brand-chartreuse" : "text-brand-jade")} />
            <span className="min-w-0">
              <span className="block text-sm font-semibold">
                {name}
                {suggested === key && !selected && (
                  <span className={cn("ml-2 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase", dark ? "bg-brand-chartreuse text-brand-evergreen" : "bg-brand-jade/10 text-brand-jadeText")}>
                    Suggested
                  </span>
                )}
              </span>
              <span className={cn("block text-xs", dark ? "text-white/70" : "text-brand-textMuted")}>{description}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
