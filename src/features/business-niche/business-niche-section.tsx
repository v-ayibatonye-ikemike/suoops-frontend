"use client";

import { useState } from "react";
import toast from "react-hot-toast";

import { getApiErrorMessage } from "@/api/errors";
import { useNextStep } from "@/features/next-steps/next-step-provider";
import { useFeatureUsage } from "@/features/next-steps/use-feature-usage";

import { useBusinessNiche, useSetBusinessNiche, useSetMenuTools } from "./api";
import { MENU_TOOL_INFO, toolsInUse, visibleTools } from "./menu-tools";
import { MENU_TOOLS, NICHES, getNiche, nicheTools, type MenuTool, type NicheItemType } from "./niches";

const GROUPS: { type: NicheItemType; label: string }[] = [
  { type: "service", label: "Bookings & services" },
  { type: "physical", label: "Orders & products" },
  { type: "stay", label: "Stays" },
];

/** Settings → Business profile: change the business type and which optional tools show in the menu. */
export function BusinessNicheSection() {
  const niche = useBusinessNiche();
  const save = useSetBusinessNiche();
  const { completed } = useNextStep();
  const [choice, setChoice] = useState<string | null>(null);

  const current = niche.data?.business_niche ?? null;
  const value = choice ?? current ?? niche.data?.suggested_niche ?? "";
  const dirty = Boolean(value) && (value !== current || !niche.data?.business_niche_confirmed);
  const shown = getNiche(value);

  const onSave = () => {
    if (!value) return;
    save.mutate(value, {
      onSuccess: () => {
        setChoice(null);
        toast.success(`Business type saved: ${getNiche(value)?.label ?? value}`);
        completed("business_niche_saved", { niche: value });
      },
    });
  };

  return (
    <section id="business-type" aria-labelledby="business-type-title" className="py-5">
      <h3 id="business-type-title" className="font-semibold">Business type</h3>
      <p className="mt-1 text-sm text-brand-textMuted">
        This sets your store button wording, the default item type, the tips you see and the tools in your menu.
      </p>
      {niche.isLoading && <p role="status" className="mt-3 text-sm">Loading…</p>}
      {niche.isError && (
        <p role="alert" className="mt-3 text-sm text-red-700">
          Could not load your business type.{" "}
          <button type="button" className="min-h-11 font-semibold underline" onClick={() => void niche.refetch()}>Retry</button>
        </p>
      )}
      {niche.data && (
        <div className="mt-4 space-y-3">
          <label htmlFor="business-type-select" className="block text-sm font-medium">Business type</label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <select
              id="business-type-select"
              value={value}
              disabled={save.isPending}
              onChange={(event) => setChoice(event.target.value)}
              className="min-h-11 w-full rounded-xl border border-brand-border bg-white px-3 text-sm sm:max-w-sm"
            >
              {!value && <option value="" disabled>Choose your business type</option>}
              {GROUPS.map((group) => (
                <optgroup key={group.type} label={group.label}>
                  {NICHES.filter((n) => n.defaultItemType === group.type).map((n) => (
                    <option key={n.key} value={n.key}>{n.label}</option>
                  ))}
                </optgroup>
              ))}
            </select>
            <button
              type="button"
              disabled={!dirty || save.isPending}
              onClick={onSave}
              className="min-h-11 shrink-0 rounded-xl bg-brand-evergreen px-4 text-sm font-semibold text-white disabled:opacity-50"
            >
              {save.isPending ? "Saving…" : "Save business type"}
            </button>
          </div>
          {shown && (
            <p className="text-sm text-brand-textMuted">
              {shown.description}.
              {!niche.data.business_niche_confirmed && value === niche.data.suggested_niche && " Suggested from your items."}
            </p>
          )}
          {save.isError && (
            <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">
              {getApiErrorMessage(save.error, "Could not save your business type. Please try again.")}
            </p>
          )}
          <MenuToolsSettings />
        </div>
      )}
    </section>
  );
}

/** Switches for the optional tools; tools already in use stay on. */
function MenuToolsSettings() {
  const { data: usage } = useFeatureUsage();
  const saveTools = useSetMenuTools();
  if (!usage) return null;

  const inUse = toolsInUse(usage);
  const visible = visibleTools(usage);
  const defaults = nicheTools(usage.business_niche);

  const toggle = (tool: MenuTool) => {
    const next = !visible[tool];
    const choices = { ...(usage.menu_tools ?? {}) };
    if (next === defaults.includes(tool)) delete choices[tool];
    else choices[tool] = next;
    saveTools.mutate(choices, {
      onSuccess: () => toast.success(`${MENU_TOOL_INFO[tool].label} ${next ? "added to" : "removed from"} your menu`),
    });
  };

  return (
    <div className="pt-3">
      <h4 id="menu-tools-title" className="text-sm font-semibold">Tools in your menu</h4>
      <p className="mt-1 text-sm text-brand-textMuted">
        Your business type picks these. Turn on anything else you need. Tools you already use stay on.
      </p>
      <ul aria-labelledby="menu-tools-title" className="mt-2 divide-y divide-slate-100 rounded-xl border border-brand-border">
        {MENU_TOOLS.map((tool) => {
          const { label, description } = MENU_TOOL_INFO[tool];
          const locked = inUse[tool];
          return (
            <li key={tool} className="flex items-center justify-between gap-3 p-3">
              <div className="min-w-0">
                <p className="text-sm font-medium">
                  {label}
                  {locked && <span className="ml-2 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-800">In use</span>}
                </p>
                <p className="text-xs text-brand-textMuted">{locked ? "You have records here, so it stays in your menu." : description}</p>
              </div>
              <button
                type="button"
                role="switch"
                aria-label={`Show ${label} in my menu`}
                aria-checked={visible[tool]}
                disabled={locked || saveTools.isPending}
                onClick={() => toggle(tool)}
                className={`relative h-6 w-11 shrink-0 rounded-full transition-colors disabled:opacity-60 ${visible[tool] ? "bg-brand-jade" : "bg-brand-border"}`}
              >
                <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${visible[tool] ? "translate-x-5" : "translate-x-0.5"}`} />
              </button>
            </li>
          );
        })}
      </ul>
      {saveTools.isError && (
        <p role="alert" className="mt-2 rounded-lg bg-red-50 p-3 text-sm text-red-800">
          {getApiErrorMessage(saveTools.error, "Could not update your menu. Please try again.")}
        </p>
      )}
    </div>
  );
}
