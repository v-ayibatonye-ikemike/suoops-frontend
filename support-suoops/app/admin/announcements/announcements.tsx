"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useAdminAuth } from "../auth-context";

const API = process.env.NEXT_PUBLIC_API_URL || "https://api.suoops.com";

type Announcement = {
  id: number; subject: string; headline: string; body: string; cta_label: string | null; cta_url: string | null;
  whatsapp_text: string | null; status: "draft" | "sending" | "sent"; recipients: number;
  stats: { email_sent?: number; email_failed?: number; whatsapp_sent?: number };
  created_by_email: string; sent_by_email: string | null; created_at: string; sent_at: string | null;
};
type Draft = { subject: string; headline: string; body: string; cta_label: string; cta_url: string; whatsapp_text: string };
type Preview = { html: string; text: string; whatsapp: string | null };

const EMPTY: Draft = { subject: "", headline: "", body: "", cta_label: "Open SuoOps", cta_url: "https://suoops.com/dashboard", whatsapp_text: "" };
const input = "mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm";
const button = "rounded-lg bg-emerald-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50";
const secondary = "rounded-lg border border-emerald-900 px-4 py-2 text-sm font-semibold text-emerald-900 disabled:opacity-50";
const when = (iso: string) => new Date(iso).toLocaleString("en-NG", { dateStyle: "medium", timeStyle: "short" });

function detail(body: unknown, fallback: string) {
  const d = (body as { detail?: unknown })?.detail;
  if (typeof d === "string") return d;
  if (Array.isArray(d)) return d.map(x => (x as { msg?: string }).msg).filter(Boolean).join(". ") || fallback;
  return fallback;
}

export function Announcements() {
  const { token, authFetch, user } = useAdminAuth();
  const [list, setList] = useState<Announcement[]>([]);
  const [current, setCurrent] = useState<Announcement | null>(null);
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [imageText, setImageText] = useState("");
  const message = useRef<HTMLTextAreaElement>(null);

  const call = useCallback(async <T,>(path: string, init?: RequestInit): Promise<T | null> => {
    setBusy(true);
    setError("");
    try {
      const res = await authFetch(`${API}/admin/announcements${path}`, init);
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(detail(body, "That didn't work. Try again."));
        return null;
      }
      return body as T;
    } catch {
      setError("Couldn't reach SuoOps. Try again.");
      return null;
    } finally {
      setBusy(false);
    }
  }, [authFetch]);

  const refresh = useCallback(async () => {
    const rows = await call<Announcement[]>("");
    if (rows) setList(rows);
  }, [call]);
  useEffect(() => { if (token) void refresh(); }, [token, refresh]);

  const open = (a: Announcement | null) => {
    setCurrent(a);
    setPreview(null);
    setNotice("");
    setError("");
    setDraft(a ? {
      subject: a.subject, headline: a.headline, body: a.body, cta_label: a.cta_label ?? "",
      cta_url: a.cta_url ?? "", whatsapp_text: a.whatsapp_text ?? "",
    } : EMPTY);
  };

  const save = async () => {
    const payload = {
      ...draft,
      cta_label: draft.cta_label.trim() || null,
      cta_url: draft.cta_url.trim() || null,
      whatsapp_text: draft.whatsapp_text.trim() || null,
    };
    const init = { method: current ? "PUT" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) };
    const saved = await call<Announcement>(current ? `/${current.id}` : "", init);
    if (!saved) return null;
    setCurrent(saved);
    await refresh();
    return saved;
  };

  const addImage = async (file: File) => {
    const form = new FormData();
    form.append("file", file);
    const at = message.current?.selectionStart ?? draft.body.length;
    const uploaded = await call<{ url: string }>("/images", { method: "POST", body: form });
    if (!uploaded) return;
    const description = imageText.replace(/[[\]\n]/g, " ").trim();
    setDraft(d => {
      const before = d.body.slice(0, at).trimEnd();
      const after = d.body.slice(at).trimStart();
      return { ...d, body: [before, `![${description}](${uploaded.url})`, after].filter(Boolean).join("\n\n") };
    });
    setImageText("");
    setNotice("Image added to the message where your cursor was. Press Preview to see it.");
  };

  const showPreview = async () => {
    const saved = current?.status === "draft" || !current ? await save() : current;
    if (!saved) return;
    const p = await call<Preview>(`/${saved.id}/preview`);
    if (p) setPreview(p);
  };

  const sendTest = async () => {
    const saved = current?.status === "draft" || !current ? await save() : current;
    if (!saved) return;
    const r = await call<{ sent_to: string }>(`/${saved.id}/test`, { method: "POST" });
    if (r) setNotice(`Test sent to ${r.sent_to}. Check your inbox before sending to everyone.`);
  };

  const sendAll = async () => {
    const saved = await save();
    if (!saved) return;
    const ok = window.confirm(
      `Send "${saved.subject}" to ${saved.recipients} businesses by email` +
      `${saved.whatsapp_text ? ", plus WhatsApp to those who messaged SuoOps in the last 24 hours" : ""}? This can't be undone.`,
    );
    if (!ok) return;
    const r = await call<Announcement>(`/${saved.id}/send`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ confirm_recipients: saved.recipients }),
    });
    if (r) {
      setCurrent(r);
      setNotice("Sending started. Refresh this page in a few minutes to see the results.");
      await refresh();
    }
  };

  const locked = current !== null && current.status !== "draft";
  const valid = draft.subject.trim().length >= 3 && draft.headline.trim().length >= 3 && draft.body.trim().length >= 10;

  return <div className="space-y-6">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Announcements</h1>
        <p className="text-slate-500">Email every active business. Unsubscribed and bounced addresses are skipped, and nobody gets the same announcement twice.</p>
      </div>
      <button type="button" className={secondary} onClick={() => open(null)}>New announcement</button>
    </div>
    {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
    {notice && <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p>}

    <div className="grid gap-6 lg:grid-cols-2">
      <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
        <h2 className="font-semibold text-slate-900">{locked ? "Sent announcement" : current ? "Edit draft" : "New announcement"}</h2>
        <fieldset disabled={locked || busy} className="space-y-3">
          <label className="block text-sm">Email subject
            <input className={input} maxLength={150} value={draft.subject} onChange={e => setDraft({ ...draft, subject: e.target.value })} />
          </label>
          <label className="block text-sm">Headline
            <input className={input} maxLength={120} value={draft.headline} onChange={e => setDraft({ ...draft, headline: e.target.value })} />
          </label>
          <label className="block text-sm">Message
            <textarea ref={message} className={`${input} font-mono`} rows={14} maxLength={8000} value={draft.body}
              onChange={e => setDraft({ ...draft, body: e.target.value })} />
            <span className="mt-1 block text-xs text-slate-500">
              Blank line = new paragraph · <code>## Heading</code> · <code>- bullet</code> · <code>**bold**</code> · <code>[link text](https://…)</code>
              <br />Personalise (also in subject and headline): <code>{"{first_name}"}</code> · <code>{"{business_name}"}</code> · <code>{"{store_link}"}</code>.
              The sign-off from Tonye, logo and footer are added for you.
            </span>
          </label>
          <div className="rounded-lg border border-slate-200 p-3">
            <label className="block text-sm">Image description
              <input className={input} maxLength={150} value={imageText} placeholder="e.g. SuoOps 2026 results"
                onChange={e => setImageText(e.target.value)} />
            </label>
            <label className="mt-2 block text-sm">Add image
              <input type="file" accept="image/png,image/jpeg,image/webp" disabled={!imageText.trim()}
                className="mt-1 block w-full text-sm disabled:opacity-50"
                onChange={e => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (file) void addImage(file);
                }} />
            </label>
            <span className="mt-1 block text-xs text-slate-500">
              Click in the message where the image should go, describe it, then choose a PNG, JPG or WEBP up to 5MB.
              Some inboxes hide images, so keep key facts in the text too.
            </span>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-sm">Button text (optional)
              <input className={input} maxLength={40} value={draft.cta_label} onChange={e => setDraft({ ...draft, cta_label: e.target.value })} />
            </label>
            <label className="block text-sm">Button link (suoops.com)
              <input className={input} maxLength={300} value={draft.cta_url} onChange={e => setDraft({ ...draft, cta_url: e.target.value })} />
            </label>
          </div>
          <label className="block text-sm">WhatsApp version (optional)
            <textarea className={input} rows={4} maxLength={1000} value={draft.whatsapp_text}
              onChange={e => setDraft({ ...draft, whatsapp_text: e.target.value })} />
            <span className="mt-1 block text-xs text-slate-500">Sent only to businesses who messaged SuoOps in the last 24 hours (free). Leave empty for email only.</span>
          </label>
        </fieldset>
        {current && !locked && <p className="text-sm text-slate-600">Will go to <strong>{current.recipients}</strong> businesses.</p>}
        {locked && current && <p className="text-sm text-slate-600">
          {current.status === "sending" ? "Sending…" : `Sent ${current.sent_at ? when(current.sent_at) : ""}`} by {current.sent_by_email}:
          {" "}{current.stats.email_sent ?? 0} emails, {current.stats.whatsapp_sent ?? 0} WhatsApp{current.stats.email_failed ? `, ${current.stats.email_failed} failed` : ""}.
        </p>}
        <div className="flex flex-wrap gap-2">
          {!locked && <button type="button" className={secondary} disabled={busy || !valid} onClick={() => void save().then(r => r && setNotice("Draft saved."))}>Save draft</button>}
          <button type="button" className={secondary} disabled={busy || !valid} onClick={() => void showPreview()}>Preview</button>
          <button type="button" className={secondary} disabled={busy || !valid} onClick={() => void sendTest()}>Send test to me</button>
          {!locked && <button type="button" className={button} disabled={busy || !valid || !user?.is_super_admin} onClick={() => void sendAll()}>
            Send to all businesses
          </button>}
        </div>
        {!user?.is_super_admin && !locked && <p className="text-xs text-slate-500">Only a super-admin can send to everyone.</p>}
      </section>

      <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
        <h2 className="font-semibold text-slate-900">Preview</h2>
        {preview ? <>
          <iframe title="Email preview" srcDoc={preview.html} sandbox="" className="h-[560px] w-full rounded-lg border border-slate-200" />
          {preview.whatsapp && <div>
            <p className="text-sm font-medium text-slate-900">WhatsApp</p>
            <p className="mt-1 whitespace-pre-wrap rounded-lg bg-emerald-50 p-3 text-sm">{preview.whatsapp}</p>
          </div>}
        </> : <p className="text-sm text-slate-500">Press Preview to see the email as a business will.</p>}
      </section>
    </div>

    <section className="rounded-xl border border-slate-200 bg-white p-4">
      <h2 className="font-semibold text-slate-900">History</h2>
      {list.length === 0 ? <p className="mt-1 text-sm text-slate-500">No announcements yet.</p> : <ul className="mt-2 divide-y divide-slate-100">
        {list.map(a => <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
          <button type="button" className="text-left underline" onClick={() => open(a)}>{a.subject}</button>
          <span className="text-slate-500">
            {a.status === "draft" ? `Draft · ${a.recipients} businesses` : a.status === "sending" ? "Sending…"
              : `Sent ${a.sent_at ? when(a.sent_at) : ""} · ${a.stats.email_sent ?? 0} emails, ${a.stats.whatsapp_sent ?? 0} WhatsApp`}
          </span>
        </li>)}
      </ul>}
    </section>
  </div>;
}
