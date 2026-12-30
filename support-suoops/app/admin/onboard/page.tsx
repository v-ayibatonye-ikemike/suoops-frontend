"use client";

import { useEffect, useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  Building2,
  CheckCircle2,
  Copy,
  Gift,
  Mail,
  MessageCircle,
  Plus,
  Tag,
  UserCheck,
  Wallet,
  X,
} from "lucide-react";
import { useAdminAuth } from "../auth-context";
import { RecentOnboardingsPanel, useRecentOnboardings, waLink } from "./recent-onboardings";

const API = process.env.NEXT_PUBLIC_API_URL || "https://api.suoops.com";
const MAX_STAFF = 5;

type NicheMode = "bookings" | "orders" | "stays";

/** From GET /admin/niches; picking one sets up their store (bookings, orders or stays). */
interface NicheOption {
  key: string;
  label: string;
  mode: NicheMode;
}

const NICHE_GROUPS: { mode: NicheMode; label: string }[] = [
  { mode: "bookings", label: "Bookings — services and jobs" },
  { mode: "orders", label: "Orders — products and made-to-order" },
  { mode: "stays", label: "Stays — rooms and shortlets" },
];

type InviteStatus =
  | "invite"
  | "invited"
  | "already_pending"
  | "already_member"
  | "is_owner"
  | "team_full"
  | "failed";

interface InvitePlan {
  email: string;
  status: InviteStatus;
  detail: string | null;
}

interface Preview {
  phone: string;
  existing_account: {
    id: number;
    name: string | null;
    business_name: string | null;
    email: string | null;
    created_at: string | null;
    invoices: number;
    wallet_naira: number;
    is_team_member: boolean;
  } | null;
  wallet_topup_naira: number;
  wallet_after_naira: number;
  business_niche: string | null;
  business_niche_label: string | null;
  invites: InvitePlan[];
  whatsapp_message: string;
  warnings: string[];
}

interface Result {
  user_id: number;
  phone: string;
  is_new_user: boolean;
  wallet_credited: boolean;
  wallet_balance_naira: number;
  team_created: boolean;
  invites: InvitePlan[];
  invites_sent: number;
  whatsapp_sent: boolean;
  whatsapp_message: string;
  message: string;
  business_niche: string | null;
  business_niche_label: string | null;
  niche_updated: boolean;
  referral_recorded: boolean;
  warnings: string[];
}

const EMPTY = {
  phone: "",
  name: "",
  business_name: "",
  business_niche: "",
  staff_emails: [""],
  notes: "",
  referral_code: "",
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Mirrors the backend's Nigerian-first normalisation so admins see the final number. */
function normalizePhone(raw: string): string | null {
  const s = raw.trim().replace(/[\s-]/g, "");
  if (!s) return null;
  const digits = s.replace(/\D/g, "");
  let out: string | null = null;
  if (s.startsWith("+")) out = `+${digits}`;
  else if (digits.startsWith("234") && digits.length === 13) out = `+${digits}`;
  else if (digits.length === 11 && digits.startsWith("0") && "789".includes(digits[1])) out = `+234${digits.slice(1)}`;
  else if (digits.length === 10 && "789".includes(digits[0])) out = `+234${digits}`;
  else if (digits.length >= 7 && !digits.startsWith("0")) out = `+${digits}`;
  return out && /^\+\d{10,15}$/.test(out) ? out : null;
}

const naira = (n: number) => `₦${n.toLocaleString("en-NG", { maximumFractionDigits: 0 })}`;

function errorText(detail: unknown): string {
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail) && detail.length) {
    const d = detail[0] as { loc?: unknown[]; msg?: string };
    const field = d.loc?.filter((p) => typeof p === "string" && p !== "body").join(" ");
    return [field, d.msg].filter(Boolean).join(": ");
  }
  return "Something went wrong";
}

/** Render WhatsApp *bold* and _italic_ the way the owner will see it. */
function WhatsAppText({ text }: { text: string }) {
  return (
    <>
      {text.split(/(\*[^*\n]+\*|_[^_\n]+_)/g).map((part, i) =>
        part.startsWith("*") && part.endsWith("*") && part.length > 2 ? (
          <strong key={i}>{part.slice(1, -1)}</strong>
        ) : part.startsWith("_") && part.endsWith("_") && part.length > 2 ? (
          <em key={i}>{part.slice(1, -1)}</em>
        ) : (
          <span key={i}>{part}</span>
        ),
      )}
    </>
  );
}

const INVITE_LABEL: Record<InviteStatus, string> = {
  invite: "Will be invited",
  invited: "Invite sent",
  already_pending: "Already invited — will re-send",
  already_member: "Already on the team",
  is_owner: "Owner's own email — skipped",
  team_full: "Team full — skipped",
  failed: "Not sent",
};

function Row({ ok, icon: Icon, children }: { ok: boolean | null; icon: typeof Wallet; children: React.ReactNode }) {
  const tone = ok === null ? "text-slate-400" : ok ? "text-emerald-600" : "text-amber-600";
  return (
    <li className="flex items-start gap-3 py-2">
      <Icon className={`h-5 w-5 mt-0.5 shrink-0 ${tone}`} aria-hidden />
      <div className="text-sm text-slate-700 min-w-0">{children}</div>
    </li>
  );
}

function useNiches() {
  const { authFetch } = useAdminAuth();
  const [niches, setNiches] = useState<NicheOption[]>([]);
  const [error, setError] = useState(false);
  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const res = await authFetch(`${API}/admin/niches`);
        if (!res.ok) throw new Error();
        const data = (await res.json()) as NicheOption[];
        if (live) setNiches(data);
      } catch {
        if (live) setError(true);
      }
    })();
    return () => {
      live = false;
    };
  }, [authFetch]);
  return { niches, error };
}

export default function SMEOnboardPage() {
  const { authFetch } = useAdminAuth();
  const recent = useRecentOnboardings();
  const { niches, error: nichesError } = useNiches();
  const [form, setForm] = useState(EMPTY);
  const [touched, setTouched] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [preview, setPreview] = useState<Preview | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [copied, setCopied] = useState(false);

  const phone = normalizePhone(form.phone);
  const emails = form.staff_emails.map((e) => e.trim()).filter(Boolean);
  const badEmails = emails.filter((e) => !EMAIL_RE.test(e));
  const fieldErrors = {
    phone: !form.phone.trim() ? "Required" : !phone ? "Enter a valid number, e.g. 08012345678" : "",
    name: form.name.trim() ? "" : "Required",
    business_name: form.business_name.trim() ? "" : "Required",
  };
  const valid = !fieldErrors.phone && !fieldErrors.name && !fieldErrors.business_name && badEmails.length === 0;

  const update = (patch: Partial<typeof EMPTY>) => {
    setForm((f) => ({ ...f, ...patch }));
    setPreview(null);
  };

  const body = () =>
    JSON.stringify({
      phone: form.phone.trim(),
      name: form.name.trim(),
      business_name: form.business_name.trim(),
      business_niche: form.business_niche || null,
      staff_emails: emails,
      notes: form.notes.trim() || null,
      referral_code: form.referral_code.trim() || null,
    });

  const call = async <T,>(path: string): Promise<T | null> => {
    setError("");
    setLoading(true);
    try {
      const res = await authFetch(`${API}${path}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: body(),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(errorText(data.detail) || `Request failed (${res.status})`);
        return null;
      }
      return data as T;
    } catch {
      setError("Network error — check your connection and try again");
      return null;
    } finally {
      setLoading(false);
    }
  };

  const review = async () => {
    setTouched(true);
    if (!valid) return;
    const data = await call<Preview>("/admin/sme-onboard/preview");
    if (data) setPreview(data);
  };

  const confirm = async () => {
    const data = await call<Result>("/admin/sme-onboard");
    if (data) {
      setResult(data);
      recent.reload();
    }
  };

  const reset = () => {
    setForm(EMPTY);
    setPreview(null);
    setResult(null);
    setTouched(false);
    setError("");
    setCopied(false);
  };

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      /* clipboard blocked — the WhatsApp link still works */
    }
  };

  const inputCls = (bad: boolean) =>
    `w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 ${
      bad ? "border-red-300 bg-red-50/40" : "border-slate-300"
    }`;

  const nicheLabel = niches.find((n) => n.key === form.business_niche)?.label;

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <Building2 className="h-6 w-6 text-emerald-600" aria-hidden />
            SME Onboarding
          </h1>
          <p className="text-slate-500 mt-1">
            Set up a business in under a minute — account, ₦500 starter wallet, staff invites and a WhatsApp guide.
          </p>
        </div>
        {recent.data && (
          <dl className="grid grid-cols-3 gap-2 text-center" aria-label="Onboarding results">
            {[
              ["Onboarded", recent.data.total.toLocaleString()],
              ["Activated", recent.data.activated.toLocaleString()],
              ["Activation", `${recent.data.activation_rate}%`],
            ].map(([k, v]) => (
              <div key={k} className="bg-white border border-slate-200 rounded-lg px-3 py-2 min-w-[92px]">
                <dt className="text-[11px] uppercase tracking-wide text-slate-500">{k}</dt>
                <dd className="text-lg font-semibold text-slate-900">{v}</dd>
              </div>
            ))}
          </dl>
        )}
      </div>

      <ol className="flex items-center gap-2 text-xs font-medium" aria-label="Progress">
        {["Details", "Review", "Done"].map((label, i) => {
          const step = result ? 2 : preview ? 1 : 0;
          return (
            <li key={label} className="flex items-center gap-2">
              <span
                aria-current={i === step ? "step" : undefined}
                className={`px-2.5 py-1 rounded-full ${
                  i === step
                    ? "bg-emerald-600 text-white"
                    : i < step
                      ? "bg-emerald-100 text-emerald-800"
                      : "bg-slate-100 text-slate-500"
                }`}
              >
                {i + 1}. {label}
              </span>
              {i < 2 && <span className="h-px w-6 bg-slate-200" aria-hidden />}
            </li>
          );
        })}
      </ol>

      {error && (
        <div role="alert" className="flex items-center gap-2 p-3 bg-red-50 text-red-700 rounded-lg text-sm">
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden />
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 items-start">
        <div className="lg:col-span-3 space-y-6">
          {/* ── Done ─────────────────────────────────────────── */}
          {result && (
            <section className="bg-white rounded-xl border border-emerald-200 p-6 space-y-4">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="h-7 w-7 text-emerald-600 shrink-0" aria-hidden />
                <div>
                  <h2 className="text-lg font-semibold text-slate-900">
                    {result.is_new_user ? `${form.business_name} is on SuoOps` : `${form.business_name} updated`}
                  </h2>
                  <p className="text-sm text-slate-500">User #{result.user_id} · {result.phone}</p>
                </div>
              </div>

              <ul className="divide-y divide-slate-100">
                <Row ok icon={UserCheck}>
                  {result.is_new_user ? "Account created" : "Existing account used — nothing duplicated"}
                </Row>
                <Row ok={result.wallet_credited ? true : null} icon={Wallet}>
                  {result.wallet_credited
                    ? `Wallet topped up — balance ${naira(result.wallet_balance_naira)}`
                    : `Wallet already had ${naira(result.wallet_balance_naira)} — no top-up needed`}
                </Row>
                {result.invites.map((i) => (
                  <Row key={i.email} ok={i.status === "invited" ? true : i.status === "failed" ? false : null} icon={Mail}>
                    <span className="font-medium">{i.email}</span> — {INVITE_LABEL[i.status]}
                    {i.detail && i.status === "failed" && <span className="text-slate-500"> ({i.detail})</span>}
                  </Row>
                ))}
                {result.business_niche_label && (
                  <Row ok={result.niche_updated ? true : null} icon={Tag}>
                    {result.niche_updated
                      ? `Niche set to ${result.business_niche_label} — their store is set up for it`
                      : `Niche kept as ${result.business_niche_label}`}
                  </Row>
                )}
                {result.referral_recorded && (
                  <Row ok icon={Gift}>
                    Referral recorded for {form.referral_code.trim()}
                  </Row>
                )}
                <Row ok={result.whatsapp_sent} icon={MessageCircle}>
                  {result.whatsapp_sent ? "WhatsApp guide sent" : "WhatsApp guide wasn't delivered"}
                </Row>
              </ul>

              {result.warnings.length > 0 && (
                <div className="rounded-lg bg-amber-50 border border-amber-200 p-3 space-y-1">
                  {result.warnings.map((w) => (
                    <p key={w} className="flex gap-2 text-sm text-amber-900">
                      <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" aria-hidden />
                      {w}
                    </p>
                  ))}
                </div>
              )}

              {!result.whatsapp_sent && (
                <div className="rounded-lg bg-amber-50 border border-amber-200 p-4 text-sm text-amber-900 space-y-3">
                  <p>
                    WhatsApp only lets us message a number that has chatted with SuoOps recently. Send the guide
                    from your phone instead so they can start today.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <a
                      href={waLink(result.phone, result.whatsapp_message)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700"
                    >
                      <MessageCircle className="h-4 w-4" aria-hidden /> Open in WhatsApp
                    </a>
                    <button
                      type="button"
                      onClick={() => copy(result.whatsapp_message)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-amber-300 rounded-lg hover:bg-amber-100"
                    >
                      <Copy className="h-4 w-4" aria-hidden /> {copied ? "Copied" : "Copy message"}
                    </button>
                  </div>
                </div>
              )}

              <div className="rounded-lg bg-slate-50 p-4 text-sm text-slate-600">
                <p className="font-medium text-slate-800">Next: get them to their first invoice</p>
                <p className="mt-1">
                  Businesses that send an invoice on day one are far more likely to stick. Before you leave, ask
                  them to send one to you from WhatsApp, and set up their store page so customers can pay online.
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                <a
                  href={`/admin/concierge?id=${result.user_id}`}
                  className="px-4 py-2 bg-emerald-900 text-white rounded-lg hover:bg-emerald-800 text-sm"
                >
                  Set up their store page
                </a>
                <button
                  type="button"
                  onClick={reset}
                  className="px-4 py-2 border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50 text-sm"
                >
                  Onboard another business
                </button>
              </div>
            </section>
          )}

          {/* ── Review ───────────────────────────────────────── */}
          {!result && preview && (
            <section className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
              <h2 className="text-lg font-semibold text-slate-900">Review before onboarding</h2>

              {preview.warnings.length > 0 && (
                <div className="rounded-lg bg-amber-50 border border-amber-200 p-3 space-y-1">
                  {preview.warnings.map((w) => (
                    <p key={w} className="flex gap-2 text-sm text-amber-900">
                      <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" aria-hidden />
                      {w}
                    </p>
                  ))}
                </div>
              )}

              <ul className="divide-y divide-slate-100">
                <Row ok icon={UserCheck}>
                  {preview.existing_account ? (
                    <>
                      Use existing account <span className="font-medium">#{preview.existing_account.id}</span> —{" "}
                      {preview.existing_account.business_name || preview.existing_account.name},{" "}
                      {preview.existing_account.invoices} invoice{preview.existing_account.invoices === 1 ? "" : "s"}
                    </>
                  ) : (
                    <>
                      Create a new account for <span className="font-medium">{form.name}</span> ({preview.phone})
                    </>
                  )}
                </Row>
                <Row ok={preview.wallet_topup_naira > 0 ? true : null} icon={Wallet}>
                  {preview.wallet_topup_naira > 0
                    ? `Add ${naira(preview.wallet_topup_naira)} so the wallet starts at ${naira(preview.wallet_after_naira)}`
                    : `Wallet already has ${naira(preview.wallet_after_naira)} — no top-up`}
                </Row>
                {preview.invites.map((i) => (
                  <Row
                    key={i.email}
                    ok={i.status === "invite" || i.status === "already_pending" ? true : null}
                    icon={Mail}
                  >
                    <span className="font-medium">{i.email}</span> — {INVITE_LABEL[i.status]}
                  </Row>
                ))}
                <Row ok={preview.business_niche_label ? true : null} icon={Tag}>
                  {preview.business_niche_label
                    ? `Niche: ${preview.business_niche_label}`
                    : "No niche yet — they can pick one in the app"}
                </Row>
                <Row ok icon={MessageCircle}>
                  Send the {preview.business_niche_label ? `${preview.business_niche_label} ` : ""}WhatsApp guide to{" "}
                  {preview.phone}
                </Row>
              </ul>

              <div className="flex flex-wrap gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPreview(null)}
                  disabled={loading}
                  className="inline-flex items-center gap-1.5 px-4 py-2 border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50 text-sm"
                >
                  <ArrowLeft className="h-4 w-4" aria-hidden /> Edit details
                </button>
                <button
                  type="button"
                  onClick={confirm}
                  disabled={loading}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 disabled:opacity-50 font-medium"
                >
                  {loading ? "Onboarding…" : preview.existing_account ? "Confirm & update" : "Confirm & onboard"}
                </button>
              </div>
            </section>
          )}

          {/* ── Details form ─────────────────────────────────── */}
          {!result && !preview && (
            <form
              noValidate
              onSubmit={(e) => {
                e.preventDefault();
                review();
              }}
              className="bg-white rounded-xl border border-slate-200 p-6 space-y-6"
            >
              <fieldset className="space-y-3">
                <legend className="text-base font-semibold text-slate-900">Business owner</legend>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {(
                    [
                      ["phone", "WhatsApp number", "tel", "08012345678"],
                      ["name", "Owner's name", "text", "Chidi Okafor"],
                      ["business_name", "Business name", "text", "Chidi's Bar & Lounge"],
                    ] as const
                  ).map(([key, label, type, placeholder]) => {
                    const err = touched ? fieldErrors[key] : "";
                    return (
                      <div key={key}>
                        <label htmlFor={`f-${key}`} className="block text-sm font-medium text-slate-700 mb-1">
                          {label}
                        </label>
                        <input
                          id={`f-${key}`}
                          type={type}
                          inputMode={key === "phone" ? "tel" : undefined}
                          autoComplete="off"
                          value={form[key]}
                          onChange={(e) => update({ [key]: e.target.value })}
                          placeholder={placeholder}
                          aria-invalid={!!err}
                          aria-describedby={`f-${key}-hint`}
                          className={inputCls(!!err)}
                        />
                        <p id={`f-${key}-hint`} className={`text-xs mt-1 ${err ? "text-red-600" : "text-slate-400"}`}>
                          {err || (key === "phone" && phone ? `Will use ${phone}` : "\u00a0")}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </fieldset>

              <div>
                <label htmlFor="f-niche" className="block text-base font-semibold text-slate-900 mb-1">
                  Business niche
                </label>
                <p className="text-xs text-slate-500 mb-2">
                  Sets up their store (bookings, orders or stays) and tailors their WhatsApp guide.
                </p>
                <select
                  id="f-niche"
                  value={form.business_niche}
                  onChange={(e) => update({ business_niche: e.target.value })}
                  className={inputCls(false)}
                >
                  <option value="">Not sure yet — they&apos;ll pick it in the app</option>
                  {NICHE_GROUPS.map((g) => {
                    const options = niches.filter((n) => n.mode === g.mode);
                    return options.length ? (
                      <optgroup key={g.mode} label={g.label}>
                        {options.map((n) => (
                          <option key={n.key} value={n.key}>
                            {n.label}
                          </option>
                        ))}
                      </optgroup>
                    ) : null;
                  })}
                </select>
                {nichesError && (
                  <p className="text-xs text-amber-700 mt-1">
                    Couldn&apos;t load the niche list. You can still onboard; they&apos;ll pick a niche in the app.
                  </p>
                )}
              </div>

              <fieldset className="space-y-2">
                <legend className="text-base font-semibold text-slate-900">
                  Staff <span className="text-xs text-slate-400 font-normal">(optional, up to {MAX_STAFF})</span>
                </legend>
                <p className="text-xs text-slate-500">
                  Each gets an email invite to join the team and invoice under this business.
                </p>
                {form.staff_emails.map((email, i) => {
                  const bad = touched && !!email.trim() && !EMAIL_RE.test(email.trim());
                  return (
                    <div key={i} className="flex gap-2">
                      <div className="flex-1 relative">
                        <Mail className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" aria-hidden />
                        <input
                          type="email"
                          aria-label={`Staff email ${i + 1}`}
                          aria-invalid={bad}
                          value={email}
                          onChange={(e) => {
                            const next = [...form.staff_emails];
                            next[i] = e.target.value;
                            update({ staff_emails: next });
                          }}
                          placeholder="staff@example.com"
                          className={`${inputCls(bad)} pl-9`}
                        />
                      </div>
                      {form.staff_emails.length > 1 && (
                        <button
                          type="button"
                          aria-label={`Remove staff email ${i + 1}`}
                          onClick={() => update({ staff_emails: form.staff_emails.filter((_, j) => j !== i) })}
                          className="p-2 text-slate-400 hover:text-red-500"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  );
                })}
                {touched && badEmails.length > 0 && (
                  <p className="text-xs text-red-600">Fix the highlighted email{badEmails.length > 1 ? "s" : ""}.</p>
                )}
                {form.staff_emails.length < MAX_STAFF && (
                  <button
                    type="button"
                    onClick={() => update({ staff_emails: [...form.staff_emails, ""] })}
                    className="flex items-center gap-1 text-sm text-emerald-700 hover:text-emerald-800"
                  >
                    <Plus className="h-4 w-4" aria-hidden /> Add staff member
                  </button>
                )}
              </fieldset>

              <div>
                <label htmlFor="f-referral" className="block text-sm font-medium text-slate-700 mb-1">
                  Referral code{" "}
                  <span className="text-xs text-slate-400 font-normal">(optional — field agent or influencer)</span>
                </label>
                <input
                  id="f-referral"
                  type="text"
                  autoComplete="off"
                  maxLength={64}
                  value={form.referral_code}
                  onChange={(e) => update({ referral_code: e.target.value })}
                  placeholder="e.g. AMAKA or ABC123"
                  className={inputCls(false)}
                />
                <p className="text-xs text-slate-400 mt-1">Only counts for new accounts. Unknown codes are skipped.</p>
              </div>

              <div>
                <label htmlFor="f-notes" className="block text-sm font-medium text-slate-700 mb-1">
                  Internal notes <span className="text-xs text-slate-400 font-normal">(saved to their concierge log)</span>
                </label>
                <textarea
                  id="f-notes"
                  value={form.notes}
                  maxLength={1000}
                  onChange={(e) => update({ notes: e.target.value })}
                  placeholder="Where you met, team size, what they need help with…"
                  rows={2}
                  className={inputCls(false)}
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full px-4 py-3 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 disabled:opacity-50 font-medium"
              >
                {loading ? "Checking…" : "Review"}
              </button>
              <p className="text-xs text-slate-400 text-center -mt-3">
                Nothing is created or sent until you confirm on the next step.
              </p>
            </form>
          )}
        </div>

        {/* ── Side: message preview + pitch ─────────────────── */}
        <aside className="lg:col-span-2 space-y-6 lg:sticky lg:top-6">
          <section aria-labelledby="wa-heading" className="bg-white rounded-xl border border-slate-200 p-4">
            <h2 id="wa-heading" className="text-sm font-semibold text-slate-900 mb-3">
              What they&apos;ll get on WhatsApp
            </h2>
            {preview || result ? (
              <div className="bg-[#e5ddd5] rounded-lg p-3">
                <div className="bg-white rounded-lg rounded-tl-none shadow-sm p-3 text-[13px] leading-relaxed text-slate-800 whitespace-pre-wrap">
                  <WhatsAppText text={(result ?? preview)!.whatsapp_message} />
                </div>
              </div>
            ) : (
              <p className="text-sm text-slate-500">
                Fill in the details and press <span className="font-medium">Review</span> to see the exact message,
                {nicheLabel ? `tailored to ${nicheLabel.toLowerCase()}.` : "tailored to their business."}
              </p>
            )}
          </section>

          <section aria-labelledby="pitch-heading" className="bg-white rounded-xl border border-slate-200 p-4">
            <h2 id="pitch-heading" className="text-sm font-semibold text-slate-900 mb-3">
              30-second pitch
            </h2>
            <ul className="space-y-2.5 text-sm text-slate-600">
              {[
                ["Invoice from WhatsApp", "Type one line, the customer gets a branded PDF and a link to pay. No app to learn."],
                ["Get paid faster", "See who owes you and let SuoOps send the reminders."],
                ["Bring the team", `Up to ${MAX_STAFF} staff invoice from their own phones — you see who sold what.`],
                ["Know your numbers", "Daily sales, cash position, stock alerts and tax reports, done for you."],
                ["No subscription", "Free to start with ₦500 wallet credit; small fee per invoice after that."],
              ].map(([title, text]) => (
                <li key={title} className="flex gap-2">
                  <CheckCircle2 className="h-4 w-4 mt-0.5 text-emerald-500 shrink-0" aria-hidden />
                  <span>
                    <span className="font-medium text-slate-800">{title}.</span> {text}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        </aside>
      </div>

      <RecentOnboardingsPanel data={recent.data} error={recent.error} onReload={recent.reload} />

    </div>
  );
}
