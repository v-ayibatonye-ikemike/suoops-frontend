"use client";

import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { Plus, Trash2 } from "lucide-react";

import { updateStorefront, type StorefrontLinks } from "@/api/payments-storefront";

const MAX_CUSTOM = 3;
const FIELDS: [Exclude<keyof StorefrontLinks, "custom">, string, string][] = [
  ["instagram", "Instagram", "@yourstore or instagram.com/yourstore"],
  ["tiktok", "TikTok", "@yourstore or tiktok.com/@yourstore"],
  ["facebook", "Facebook", "facebook.com/yourpage"],
  ["x", "X (Twitter)", "@yourstore or x.com/yourstore"],
  ["youtube", "YouTube", "@yourchannel or youtube.com/@yourchannel"],
  ["whatsapp", "WhatsApp number", "0803 123 4567"],
  ["website", "Website", "https://yourstore.com"],
];

type Custom = { label: string; url: string };
type Form = Record<Exclude<keyof StorefrontLinks, "custom">, string> & { custom: Custom[] };

const toForm = (links?: StorefrontLinks | null): Form => ({
  instagram: links?.instagram ?? "", tiktok: links?.tiktok ?? "", facebook: links?.facebook ?? "",
  x: links?.x ?? "", youtube: links?.youtube ?? "", whatsapp: links?.whatsapp ? `+${links.whatsapp}` : "",
  website: links?.website ?? "", custom: links?.custom?.length ? links.custom.map((c) => ({ ...c })) : [],
});

/** Quick checks before saving; the server does the full per-network validation. */
export function linksProblem(form: Form): string | null {
  for (const [key, label] of FIELDS) {
    if (/^http:\/\//i.test(form[key].trim())) return `${label}: links must start with https://`;
  }
  for (const [index, item] of form.custom.entries()) {
    const label = item.label.trim();
    const url = item.url.trim();
    if (!label && !url) continue;
    if (!label || !url) return `Custom link ${index + 1}: add both a label and a link.`;
    if (!/^https:\/\//i.test(url)) return `Custom link ${index + 1}: links must start with https://`;
  }
  return null;
}

function errorMessage(error: unknown): string {
  const detail = (error as { response?: { data?: { detail?: unknown } } })?.response?.data?.detail;
  return typeof detail === "string" ? detail : "Could not save your links. Check them and try again.";
}

const input = "mt-1 block w-full rounded-lg border border-brand-border bg-white px-3 py-2 text-sm text-brand-text focus:border-brand-jade focus:outline-none focus:ring-1 focus:ring-brand-jade";

export function StoreLinksEditor({ saved }: { saved?: StorefrontLinks | null }) {
  const queryClient = useQueryClient();
  const [form, setForm] = useState<Form>(() => toForm(saved));
  const [problem, setProblem] = useState("");
  const savedKey = JSON.stringify(saved ?? {});
  useEffect(() => { setForm(toForm(JSON.parse(savedKey) as StorefrontLinks)); }, [savedKey]);

  const save = useMutation({
    mutationFn: () => {
      const { custom, ...rest } = form;
      const links: StorefrontLinks = Object.fromEntries(Object.entries(rest).map(([k, v]) => [k, v.trim()]));
      links.custom = custom.map((c) => ({ label: c.label.trim(), url: c.url.trim() })).filter((c) => c.label || c.url);
      return updateStorefront({ links });
    },
    onSuccess: () => {
      setProblem("");
      toast.success("Links saved — they now show on your store page.");
      void queryClient.invalidateQueries({ queryKey: ["storefrontStatus"] });
    },
    onError: (error) => {
      const message = errorMessage(error);
      setProblem(message);
      toast.error(message);
    },
  });

  const submit = () => {
    const issue = linksProblem(form);
    setProblem(issue ?? "");
    if (!issue) save.mutate();
  };
  const setCustom = (index: number, patch: Partial<Custom>) =>
    setForm((f) => ({ ...f, custom: f.custom.map((c, i) => (i === index ? { ...c, ...patch } : c)) }));

  return (
    <div id="store-links" className="space-y-3 rounded-lg border border-brand-border p-3">
      <p className="text-xs text-brand-textMuted">
        Turn your store page into your link-in-bio. Buyers see these as buttons under your store name. Leave a field blank to hide it.
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        {FIELDS.map(([key, label, placeholder]) => (
          <label key={key} className="block text-xs font-medium text-brand-textMuted">
            {label}
            <input type={key === "whatsapp" ? "tel" : "text"} inputMode={key === "whatsapp" ? "tel" : "url"}
              value={form[key]} maxLength={key === "whatsapp" ? 40 : 300} placeholder={placeholder}
              autoComplete="off" spellCheck={false}
              onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))} className={input} />
          </label>
        ))}
      </div>
      <fieldset className="space-y-2">
        <legend className="text-xs font-medium text-brand-textMuted">Other links (up to {MAX_CUSTOM})</legend>
        {form.custom.map((item, index) => (
          <div key={index} className="flex flex-wrap items-end gap-2 sm:flex-nowrap">
            <label className="block min-w-0 flex-1 basis-full text-xs text-brand-textMuted sm:basis-auto">
              Label
              <input value={item.label} maxLength={40} placeholder="e.g. Price list"
                onChange={(e) => setCustom(index, { label: e.target.value })} className={input} />
            </label>
            <label className="block min-w-0 flex-[2] text-xs text-brand-textMuted">
              Link
              <input value={item.url} maxLength={300} inputMode="url" placeholder="https://…" spellCheck={false}
                onChange={(e) => setCustom(index, { url: e.target.value })} className={input} />
            </label>
            <button type="button" aria-label={`Remove link ${index + 1}`}
              onClick={() => setForm((f) => ({ ...f, custom: f.custom.filter((_, i) => i !== index) }))}
              className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg text-rose-700 hover:bg-rose-50">
              <Trash2 aria-hidden className="h-4 w-4" />
            </button>
          </div>
        ))}
        {form.custom.length < MAX_CUSTOM && (
          <button type="button" onClick={() => setForm((f) => ({ ...f, custom: [...f.custom, { label: "", url: "" }] }))}
            className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-brand-jadeText">
            <Plus aria-hidden className="h-4 w-4" /> Add a link
          </button>
        )}
      </fieldset>
      {problem && <p role="alert" className="text-xs text-rose-700">{problem}</p>}
      <button type="button" onClick={submit} disabled={save.isPending}
        className="min-h-12 w-full rounded-xl bg-brand-evergreen px-4 py-3 font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60">
        {save.isPending ? "Saving…" : "Save links"}
      </button>
    </div>
  );
}
