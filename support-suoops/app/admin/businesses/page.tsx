"use client";

import { Fragment, useEffect, useState, useCallback } from "react";
import {
  Search,
  AlertCircle,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  FileText,
  Users,
  AlertTriangle,
  Clock,
  Zap,
  UserX,
  Target,
  Shield,
  Heart,
  Phone,
  Mail,
  MessageCircle,
  Download,
  Sprout,
} from "lucide-react";
import { useAdminAuth } from "../auth-context";
import { RetentionPanel } from "./retention-panel";

// ─── Types ───────────────────────────────────────────────────────

interface BusinessItem {
  id: number;
  name: string;
  business_name: string | null;
  phone: string | null;
  email: string | null;
  plan: string;
  created_at: string;
  last_login: string | null;
  subscription_started_at: string | null;
  subscription_expires_at: string | null;
  subscription_status: string;
  days_until_expiry: number | null;
  invoice_balance: number;
  total_revenue: number;
  total_expenses: number;
  net_income: number;
  invoices_total: number;
  invoices_paid: number;
  invoices_pending: number;
  collection_rate: number;
  customers_count: number;
  invoices_this_month: number;
  last_invoice_date: string | null;
  days_since_last_invoice: number | null;
  avg_invoice_value: number;
  health_score: number;
  risk_flags: string[];
  has_outlier_invoice: boolean;
}

interface BusinessSummary {
  total: number;
  healthy: number;
  at_risk: number;
  inactive: number;
  never_invoiced: number;
  churned?: number;
  power_users?: number;
  expense_review?: number;
  upgrade_candidates: number;
  excluded_count: number;
}

interface BusinessListResponse {
  businesses: BusinessItem[];
  total: number;
  page: number;
  page_size: number;
  summary: BusinessSummary;
}

interface InvoiceRow {
  verification_reason?: string | null;
  id: number;
  invoice_id: string;
  amount: number;
  status: string;
  invoice_type: string;
  channel: string | null;
  customer_name: string | null;
  created_at: string;
  due_date: string | null;
  paid_at: string | null;
  payment_method: string;
}

type SortKey =
  | "health_score"
  | "total_revenue"
  | "invoices_total"
  | "created_at"
  | "last_login"
  | "last_activity"
  | "name"
  | "collection_rate";
type RiskFilter =
  | ""
  | "at_risk"
  | "healthy"
  | "inactive"
  | "churned"
  | "never_invoiced"
  | "power_user"
  | "expense_review";

// Segments double as the growth playbook: each one says who is in it and what
// to do next, so the page drives outreach instead of only reporting.
const SEGMENTS: {
  key: RiskFilter;
  label: string;
  count: (s: BusinessSummary) => number | undefined;
  hint: string;
  icon: React.ElementType;
  tone: string;
  // Default sort that surfaces the most actionable rows first.
  sort: [SortKey, "asc" | "desc"];
}[] = [
  { key: "", label: "All", count: (s) => s.total, hint: "Every business, worst health first", icon: Users, tone: "emerald", sort: ["health_score", "asc"] },
  { key: "healthy", label: "Healthy", count: (s) => s.healthy, hint: "Health 60+ · ask for referrals & reviews", icon: Heart, tone: "emerald", sort: ["total_revenue", "desc"] },
  { key: "power_user", label: "Power users", count: (s) => s.power_users, hint: "10+ invoices this month · champions", icon: Zap, tone: "emerald", sort: ["invoices_total", "desc"] },
  { key: "at_risk", label: "At risk", count: (s) => s.at_risk, hint: "Health under 40 · personal check-in", icon: AlertTriangle, tone: "red", sort: ["health_score", "asc"] },
  { key: "never_invoiced", label: "Never invoiced", count: (s) => s.never_invoiced, hint: "Signed up, no invoice · onboarding nudge", icon: Sprout, tone: "amber", sort: ["created_at", "desc"] },
  { key: "inactive", label: "Inactive", count: (s) => s.inactive, hint: "No invoice in 30d or never · re-engage", icon: Clock, tone: "amber", sort: ["last_activity", "desc"] },
  { key: "churned", label: "Churned", count: (s) => s.churned, hint: "Invoiced before, silent 60d+ · win-back", icon: UserX, tone: "red", sort: ["total_revenue", "desc"] },
  { key: "expense_review", label: "Expense review", count: (s) => s.expense_review, hint: "Expense records to verify", icon: Target, tone: "amber", sort: ["health_score", "asc"] },
];

const TONES: Record<string, { active: string; text: string }> = {
  emerald: { active: "border-emerald-300 bg-emerald-50", text: "text-emerald-700" },
  red: { active: "border-red-300 bg-red-50", text: "text-red-700" },
  amber: { active: "border-amber-300 bg-amber-50", text: "text-amber-700" },
};

const SORT_KEYS: SortKey[] = [
  "health_score",
  "total_revenue",
  "invoices_total",
  "created_at",
  "last_login",
  "last_activity",
  "name",
  "collection_rate",
];

function ExpenseReview({ id, token }: { id: number; token: string }) {
  const [offset, setOffset] = useState(0);
  const [result, setResult] = useState<{ invoices: InvoiceRow[]; total: number }>();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    const api = process.env.NEXT_PUBLIC_API_URL || "https://api.suoops.com";
    fetch(`${api}/admin/businesses/${id}/invoices?invoice_type=expense_review&limit=10&offset=${offset}`, {
      headers: { Authorization: `Bearer ${token}` }, signal: controller.signal,
    }).then(response => {
      if (!response.ok) throw new Error("Could not load expenses");
      return response.json();
    }).then(data => {
      if (!controller.signal.aborted) setResult(data);
    }).catch(() => {
      if (!controller.signal.aborted) setFailed(true);
    });
    return () => controller.abort();
  }, [id, token, offset]);
  function changePage(next: number) {
    setResult(undefined);
    setOffset(next);
  }
  return (
    <section className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs">
      <h3 className="font-semibold">Expenses needing review</h3>
      {failed ? <p role="alert">Could not load expenses. Reopen the business to retry.</p> :
        !result ? <p>Loading expenses…</p> : <>
          {!result.total && <p>No outstanding reviews.</p>}
          {result.invoices.map(row => (
            <div key={row.id} className="mt-2 border-t border-amber-200 pt-2">
              <strong>₦{row.amount.toLocaleString("en-NG")} · {row.customer_name || "No supplier"}</strong>
              {" · "}{(row.due_date || row.created_at).slice(0, 10)} · {row.invoice_id}
              <p>{row.status === "expense_draft" ? "Draft · Excluded from totals" : "Included in totals"} — {row.verification_reason}</p>
            </div>
          ))}
          {offset > 0 && <button className="mr-4 underline" onClick={() => changePage(offset - 10)}>Newer expenses</button>}
          {offset + 10 < result.total && <button className="underline" onClick={() => changePage(offset + 10)}>Older expenses</button>}
        </>}
    </section>
  );
}

// ─── Helpers ─────────────────────────────────────────────────────

function formatNaira(amount: number): string {
  if (amount >= 1_000_000) return `₦${(amount / 1_000_000).toFixed(1)}M`;
  if (amount >= 1_000) return `₦${(amount / 1_000).toFixed(amount < 100_000 ? 1 : 0)}k`;
  return `₦${amount.toLocaleString()}`;
}

function whatsappNumber(phone: string | null): string | null {
  const digits = (phone || "").replace(/\D/g, "");
  return digits.length >= 10 ? digits : null;
}

// Outreach copy picked from the business's own state, so a quick "WhatsApp"
// click opens a message that fits (onboarding, win-back, thank-you, check-in).
function outreachMessage(biz: BusinessItem): string {
  const first = (biz.name || "there").split(" ")[0];
  if (biz.risk_flags.includes("never_invoiced")) {
    return `Hi ${first}, it's the SuoOps team. We noticed you haven't sent your first invoice yet. Want us to help you set it up? It takes 2 minutes and you can do it right here on WhatsApp.`;
  }
  if (biz.risk_flags.includes("inactive_30d") || biz.risk_flags.includes("inactive_60d")) {
    return `Hi ${first}, it's the SuoOps team. We haven't seen an invoice from ${biz.business_name || "your business"} in a while. Is anything getting in the way? We'd love to help you get paid faster.`;
  }
  if (biz.risk_flags.includes("power_user")) {
    return `Hi ${first}, it's the SuoOps team. Thank you for being one of our most active businesses! Is there anything we can do better for you? And if SuoOps has helped you, we'd love it if you shared it with another business owner.`;
  }
  return `Hi ${first}, it's the SuoOps team checking in. How is invoicing going for ${biz.business_name || "your business"}? Anything we can help with?`;
}

function csvCell(v: unknown): string {
  const text = v === null || v === undefined ? "" : String(v);
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function timeAgo(dateStr: string | null): string {
  if (!dateStr) return "Never";
  const d = new Date(dateStr);
  const now = new Date();
  const days = Math.floor((now.getTime() - d.getTime()) / 86400000);
  if (days === 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days < 7) return `${days}d ago`;
  if (days < 30) return `${Math.floor(days / 7)}w ago`;
  if (days < 365) return `${Math.floor(days / 30)}mo ago`;
  return `${Math.floor(days / 365)}y ago`;
}

// Health bands — single source of truth, aligned with the backend summary/filter
// cutoffs (Healthy >= 60, At Risk < 40). Fair (40-59) is the middle band; the
// At-Risk card/filter groups both "At Risk" (20-39) and "Critical" (<20).
function healthColor(score: number): string {
  if (score >= 60) return "text-emerald-700 bg-emerald-100";
  if (score >= 40) return "text-blue-700 bg-blue-100";
  if (score >= 20) return "text-amber-700 bg-amber-100";
  return "text-red-700 bg-red-100";
}

function healthLabel(score: number): string {
  if (score >= 60) return "Healthy";
  if (score >= 40) return "Fair";
  if (score >= 20) return "At Risk";
  return "Critical";
}

function invoiceStatusBadge(status: string) {
  const styles: Record<string, string> = {
    paid: "bg-emerald-100 text-emerald-700",
    pending: "bg-amber-100 text-amber-700",
    overdue: "bg-red-100 text-red-700",
    cancelled: "bg-slate-100 text-slate-500",
  };
  return (
    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-medium ${styles[status] || "bg-slate-100 text-slate-500"}`}>
      {status}
    </span>
  );
}

// How a paid invoice was collected. 'manual' (self-marked) is highlighted amber
// because a large self-marked invoice may not reflect money that actually moved.
function paymentMethodBadge(method: string) {
  if (!method) return <span className="text-slate-300">—</span>;
  const styles: Record<string, string> = {
    online: "bg-emerald-100 text-emerald-700",
    storefront: "bg-blue-100 text-blue-700",
    manual: "bg-amber-100 text-amber-700",
  };
  const labels: Record<string, string> = {
    online: "Online",
    storefront: "Storefront",
    manual: "Manual",
  };
  return (
    <span
      className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-medium ${styles[method] || "bg-slate-100 text-slate-500"}`}
      title={method === "manual" ? "Self-marked as paid — verify money actually moved" : "Collected via a payment rail"}
    >
      {labels[method] || method}
    </span>
  );
}

function riskFlagBadge(flag: string) {
  const map: Record<string, { label: string; color: string; icon: React.ElementType }> = {
    expense_review: { label: "Expense review", color: "bg-amber-100 text-amber-900", icon: AlertTriangle },
    never_invoiced: { label: "Never Invoiced", color: "bg-slate-100 text-slate-600", icon: FileText },
    inactive_30d: { label: "Inactive 30d", color: "bg-amber-100 text-amber-700", icon: Clock },
    inactive_60d: { label: "Inactive 60d", color: "bg-red-100 text-red-700", icon: UserX },
    low_collection: { label: "Low Collection", color: "bg-orange-100 text-orange-700", icon: Target },
    power_user: { label: "Power User", color: "bg-emerald-100 text-emerald-700", icon: Zap },
    duplicate_invoices: { label: "Duplicate invoices", color: "bg-red-100 text-red-700", icon: AlertCircle },
  };
  const info = map[flag] || { label: flag, color: "bg-slate-100 text-slate-500", icon: AlertCircle };
  const Icon = info.icon;
  return (
    <span key={flag} className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium ${info.color}`}>
      <Icon className="h-2.5 w-2.5" />
      {info.label}
    </span>
  );
}

// ─── Page ────────────────────────────────────────────────────────

export default function BusinessesPage() {
  const { token, user, authFetch } = useAdminAuth();
  const [data, setData] = useState<BusinessListResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  // Filters & pagination
  const [page, setPage] = useState(1);
  const [sortBy, setSortBy] = useState<SortKey>("health_score");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("asc");
  const [riskFilter, setRiskFilter] = useState<RiskFilter>("");
  const [search, setSearch] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [urlReady, setUrlReady] = useState(false);
  const [exporting, setExporting] = useState(false);
  const pageSize = 25;

  // Filters live in the URL (?q=&filter=&sort=&order=) so views can be shared and
  // linked to from elsewhere (e.g. Top Invoicers on the Metrics page).
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const q = params.get("q") || "";
    const filter = params.get("filter") || "";
    const sort = params.get("sort") as SortKey | null;
    const order = params.get("order");
    setSearch(q);
    setSearchInput(q);
    if (SEGMENTS.some((seg) => seg.key === filter)) setRiskFilter(filter as RiskFilter);
    if (sort && SORT_KEYS.includes(sort)) setSortBy(sort);
    if (order === "asc" || order === "desc") setSortOrder(order);
    setUrlReady(true);
  }, []);

  useEffect(() => {
    if (!urlReady) return;
    const params = new URLSearchParams();
    if (search) params.set("q", search);
    if (riskFilter) params.set("filter", riskFilter);
    if (sortBy !== "health_score" || sortOrder !== "asc") {
      params.set("sort", sortBy);
      params.set("order", sortOrder);
    }
    const qs = params.toString();
    window.history.replaceState(null, "", qs ? `?${qs}` : window.location.pathname);
  }, [urlReady, search, riskFilter, sortBy, sortOrder]);

  function selectSegment(key: RiskFilter) {
    const seg = SEGMENTS.find((x) => x.key === key);
    setRiskFilter(key);
    if (seg) {
      setSortBy(seg.sort[0]);
      setSortOrder(seg.sort[1]);
    }
    setPage(1);
  }

  // Expanded row
  const [expandedId, setExpandedId] = useState<number | null>(null);
  // Lazy-loaded per-business invoice drill-down
  const [invoicesById, setInvoicesById] = useState<Record<number, InvoiceRow[]>>({});
  const [invLoadingId, setInvLoadingId] = useState<number | null>(null);

  const toggleExpand = useCallback(async (bizId: number) => {
    const opening = expandedId !== bizId;
    setExpandedId(opening ? bizId : null);
    if (!opening || invoicesById[bizId] || !token) return;
    setInvLoadingId(bizId);
    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || "https://api.suoops.com";
      const res = await fetch(`${apiUrl}/admin/businesses/${bizId}/invoices?limit=20`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const body = await res.json();
        setInvoicesById((prev) => ({ ...prev, [bizId]: body.invoices ?? [] }));
      } else {
        setInvoicesById((prev) => ({ ...prev, [bizId]: [] }));
      }
    } catch {
      setInvoicesById((prev) => ({ ...prev, [bizId]: [] }));
    } finally {
      setInvLoadingId(null);
    }
  }, [expandedId, invoicesById, token]);

  // Super-admin: confirm an invoice the low-trust guard held for review. Only
  // after verifying the payment landed — this counts toward GMV.
  async function forceConfirm(bizId: number, invoiceId: string) {
    if (
      !window.confirm(
        `Mark ${invoiceId} as PAID? This bypasses the low-trust hold and WILL count toward GMV. Only do this after you've verified the payment actually landed.`,
      )
    )
      return;
    const apiUrl = process.env.NEXT_PUBLIC_API_URL || "https://api.suoops.com";
    try {
      const res = await authFetch(`${apiUrl}/admin/invoices/${invoiceId}/force-confirm`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.detail || "Force-confirm failed");
      // Refresh this business's invoices so the new status shows.
      const inv = await authFetch(`${apiUrl}/admin/businesses/${bizId}/invoices?limit=20`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (inv.ok) {
        const b = await inv.json();
        setInvoicesById((prev) => ({ ...prev, [bizId]: b.invoices ?? [] }));
      }
    } catch (err) {
      alert(err instanceof Error ? err.message : "Force-confirm failed");
    }
  }

  const fetchData = useCallback(async () => {
    if (!token || !urlReady) return;
    setIsLoading(true);
    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || "https://api.suoops.com";
      const params = new URLSearchParams({
        page: page.toString(),
        page_size: pageSize.toString(),
        sort_by: sortBy,
        sort_order: sortOrder,
      });
      if (riskFilter) params.set("risk_filter", riskFilter);
      if (search) params.set("search", search);

      const res = await fetch(`${apiUrl}/admin/businesses?${params}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error("Failed to fetch business data");
      setData(await res.json());
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error loading data");
    } finally {
      setIsLoading(false);
    }
  }, [token, urlReady, page, sortBy, sortOrder, riskFilter, search, pageSize]);

  // Export the whole current segment (all pages) for outreach campaigns.
  async function exportCsv() {
    if (!token || !data) return;
    setExporting(true);
    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || "https://api.suoops.com";
      const rows: BusinessItem[] = [];
      for (let p = 1; p <= Math.ceil(data.total / 100); p++) {
        const params = new URLSearchParams({ page: String(p), page_size: "100", sort_by: sortBy, sort_order: sortOrder });
        if (riskFilter) params.set("risk_filter", riskFilter);
        if (search) params.set("search", search);
        const res = await fetch(`${apiUrl}/admin/businesses?${params}`, { headers: { Authorization: `Bearer ${token}` } });
        if (!res.ok) throw new Error("Export failed");
        rows.push(...((await res.json()) as BusinessListResponse).businesses);
      }
      const header = [
        "id", "name", "business_name", "phone", "email", "health_score", "invoices_total",
        "invoices_this_month", "invoiced_naira", "collection_rate", "last_invoice_date", "last_login", "joined", "flags",
      ];
      const lines = rows.map((b) =>
        [
          b.id, b.name, b.business_name, b.phone, b.email, b.health_score, b.invoices_total, b.invoices_this_month,
          b.total_revenue, b.collection_rate, b.last_invoice_date, b.last_login, b.created_at, b.risk_flags.join(" "),
        ].map(csvCell).join(","),
      );
      const blob = new Blob([[header.join(","), ...lines].join("\n")], { type: "text/csv" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `suoops-businesses-${riskFilter || "all"}-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      alert(err instanceof Error ? err.message : "Export failed");
    } finally {
      setExporting(false);
    }
  }

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  function handleSort(key: SortKey) {
    if (sortBy === key) {
      setSortOrder(sortOrder === "asc" ? "desc" : "asc");
    } else {
      setSortBy(key);
      setSortOrder(key === "name" || key === "created_at" ? "asc" : "desc");
    }
    setPage(1);
  }

  function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    setSearch(searchInput.trim());
    setPage(1);
  }

  const totalPages = data ? Math.ceil(data.total / pageSize) : 0;

  // Summary stats across ALL matching businesses (from the backend aggregate,
  // not just the current page — the page is sorted worst-first, so page-derived
  // counts would wrongly show e.g. "Healthy 0").
  const activeSegment = SEGMENTS.find((seg) => seg.key === riskFilter) ?? SEGMENTS[0];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Business Intelligence</h1>
        <p className="text-slate-500">Health & activity for every business on SuoOps</p>
        <p className="mt-0.5 text-xs text-slate-400">
          Revenue = <strong>Invoiced</strong> (billed), lifetime — differs from Metrics/Dashboard{" "}
          <strong>GMV</strong> (paid, in the selected period). Single invoices above ₦50M are
          capped out and flagged ⚠.
        </p>
      </div>

      {error && (
        <div role="alert" className="flex items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <span className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4" />
            {error}
          </span>
          <button onClick={fetchData} className="font-medium underline">
            Try again
          </button>
        </div>
      )}

      {/* Segments — counts are across ALL businesses (backend aggregate), not the page */}
      <div className="grid gap-3 grid-cols-2 md:grid-cols-4">
        {SEGMENTS.map((seg) => {
          const Icon = seg.icon;
          const active = riskFilter === seg.key;
          const tone = TONES[seg.tone];
          const value = data ? seg.count(data.summary) : undefined;
          return (
            <button
              key={seg.key || "all"}
              onClick={() => selectSegment(seg.key)}
              className={`rounded-lg border p-4 text-left transition-colors ${active ? tone.active : "border-slate-200 bg-white hover:bg-slate-50"}`}
            >
              <div className={`flex items-center gap-2 text-sm ${active ? tone.text : "text-slate-600"}`}>
                <Icon className="h-4 w-4" />
                {seg.label}
              </div>
              <p className={`mt-1 text-xl font-bold ${active ? tone.text : "text-slate-900"}`}>
                {value === undefined ? "—" : value.toLocaleString()}
              </p>
              <p className="mt-0.5 text-[11px] leading-snug text-slate-400">{seg.hint}</p>
              {seg.key === "" && (data?.summary.excluded_count ?? 0) > 0 && (
                <p className="mt-0.5 text-[10px] text-slate-400" title="Internal/test accounts (METRICS_EXCLUDED_EMAILS) hidden from analytics">
                  +{data?.summary.excluded_count} internal excluded
                </p>
              )}
            </button>
          );
        })}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <form onSubmit={handleSearch} className="flex-1 min-w-[200px] max-w-sm">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search name, business, phone, email…"
              className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-10 pr-4 text-sm focus:border-emerald-500 focus:outline-hidden focus:ring-1 focus:ring-emerald-500"
            />
          </div>
        </form>

        <select
          value={`${sortBy}:${sortOrder}`}
          onChange={(e) => {
            const [key, order] = e.target.value.split(":");
            setSortBy(key as SortKey);
            setSortOrder(order as "asc" | "desc");
            setPage(1);
          }}
          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-emerald-500 focus:outline-hidden"
          aria-label="Sort businesses"
        >
          <option value="health_score:asc">Worst health first</option>
          <option value="health_score:desc">Best health first</option>
          <option value="total_revenue:desc">Most invoiced (₦)</option>
          <option value="invoices_total:desc">Most invoices</option>
          <option value="last_activity:desc">Recently invoiced</option>
          <option value="last_activity:asc">Longest since invoice</option>
          <option value="last_login:desc">Recently logged in</option>
          <option value="created_at:desc">Newest signups</option>
          <option value="created_at:asc">Oldest signups</option>
          <option value="collection_rate:asc">Lowest collection</option>
          <option value="name:asc">Name A–Z</option>
        </select>

        {(search || riskFilter) && (
          <button
            onClick={() => {
              setSearch("");
              setSearchInput("");
              selectSegment("");
            }}
            className="rounded-lg bg-slate-100 px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-200"
          >
            Clear filters
          </button>
        )}

        <div className="ml-auto flex items-center gap-3">
          <span className="text-sm text-slate-500">
            {data ? `${data.total.toLocaleString()} ${activeSegment.label.toLowerCase()} businesses` : ""}
            {search && ` matching “${search}”`}
          </span>
          <button
            onClick={exportCsv}
            disabled={!data?.total || exporting}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
            title="Download every business in this segment as CSV for outreach"
          >
            <Download className="h-3.5 w-3.5" />
            {exporting ? "Exporting…" : "Export CSV"}
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        {isLoading ? (
          <div className="flex items-center justify-center py-16">
            <div className="h-8 w-8 animate-spin rounded-full border-4 border-emerald-600 border-t-transparent" />
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50 text-left text-xs font-medium uppercase tracking-wider text-slate-500">
                    <th className="px-4 py-3">
                      <button onClick={() => handleSort("name")} className="flex items-center gap-1 hover:text-slate-700">
                        Business <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                    <th className="px-4 py-3">
                      <button onClick={() => handleSort("health_score")} className="flex items-center gap-1 hover:text-slate-700">
                        Health <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                    <th className="px-4 py-3">
                      <button onClick={() => handleSort("total_revenue")} className="flex items-center gap-1 hover:text-slate-700" title="Total invoiced revenue (money billed, not necessarily collected)">
                        Invoiced <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                    <th className="px-4 py-3">
                      <button onClick={() => handleSort("invoices_total")} className="flex items-center gap-1 hover:text-slate-700">
                        Invoices <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                    <th className="px-4 py-3">
                      <button onClick={() => handleSort("collection_rate")} className="flex items-center gap-1 hover:text-slate-700" title="Share of invoices marked paid in-app. Offline/bank-transfer payments that weren't marked paid are not counted, so this understates real collection for manual-invoice sellers.">
                        Collection <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                    <th className="px-4 py-3">
                      <button onClick={() => handleSort("last_activity")} className="flex items-center gap-1 hover:text-slate-700" title="Last invoice created · last login">
                        Last Active <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                    <th className="px-4 py-3">Flags</th>
                  </tr>
                </thead>
                <tbody>
                  {data?.businesses.map((biz) => (
                    <Fragment key={biz.id}>
                      <tr
                        onClick={() => toggleExpand(biz.id)}
                        className={`border-b border-slate-50 cursor-pointer transition-colors ${
                          expandedId === biz.id ? "bg-slate-50" : "hover:bg-slate-50/50"
                        } ${biz.health_score < 40 ? "bg-red-50/30" : ""}`}
                      >
                        {/* Business */}
                        <td className="px-4 py-3">
                          <div className="font-medium text-slate-900 text-sm">
                            {biz.business_name || biz.name}
                          </div>
                          <div className="text-xs text-slate-500">
                            {biz.business_name ? biz.name : biz.phone}
                          </div>
                          <a
                            href={`/admin/concierge?id=${biz.id}`}
                            onClick={(e) => e.stopPropagation()}
                            className="text-xs text-emerald-800 underline"
                          >
                            Set up page
                          </a>
                        </td>

                        {/* Health */}
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <div className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold ${healthColor(biz.health_score)}`}>
                              <Shield className="h-3 w-3" />
                              {biz.health_score}
                            </div>
                            <span className="text-[10px] text-slate-400">{healthLabel(biz.health_score)}</span>
                          </div>
                        </td>

                        {/* Revenue */}
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-1.5">
                            <span className="text-sm font-semibold text-slate-900">{formatNaira(biz.total_revenue)}</span>
                            {biz.has_outlier_invoice && (
                              <span
                                className="inline-flex items-center rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-medium text-amber-700"
                                title="Has a revenue invoice above ₦50M — excluded from this total (likely junk/test). Investigate."
                              >
                                ⚠ outlier
                              </span>
                            )}
                          </div>
                          {biz.total_expenses > 0 && (
                            <div className="text-xs text-slate-400">
                              Net: {formatNaira(biz.net_income)}
                            </div>
                          )}
                        </td>

                        {/* Invoices */}
                        <td className="px-4 py-3">
                          <div className="text-sm font-semibold text-slate-900">{biz.invoices_total}</div>
                          <div className="text-xs text-slate-400">
                            {biz.invoices_this_month} this mo
                          </div>
                        </td>

                        {/* Collection */}
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <div className="h-1.5 w-12 rounded-full bg-slate-100">
                              <div
                                className={`h-1.5 rounded-full ${
                                  biz.collection_rate >= 70 ? "bg-emerald-500" :
                                  biz.collection_rate >= 40 ? "bg-amber-500" :
                                  "bg-red-500"
                                }`}
                                style={{ width: `${Math.min(biz.collection_rate, 100)}%` }}
                              />
                            </div>
                            <span className="text-xs font-medium text-slate-600">{biz.collection_rate}%</span>
                          </div>
                        </td>

                        {/* Last Active */}
                        <td className="px-4 py-3 text-xs text-slate-500">
                          <div title="Last invoice created">
                            <FileText className="mr-1 inline h-3 w-3 text-slate-400" />
                            {biz.last_invoice_date ? timeAgo(biz.last_invoice_date) : "No invoice"}
                          </div>
                          <div className="text-slate-400" title="Last login">
                            <Users className="mr-1 inline h-3 w-3" />
                            {timeAgo(biz.last_login)}
                          </div>
                        </td>

                        {/* Flags */}
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap gap-1 max-w-[200px]">
                            {biz.risk_flags.slice(0, 2).map((f) => riskFlagBadge(f))}
                            {biz.risk_flags.length > 2 && (
                              <span className="text-[10px] text-slate-400">+{biz.risk_flags.length - 2}</span>
                            )}
                          </div>
                        </td>
                      </tr>

                      {/* Expanded Detail Row */}
                      {expandedId === biz.id && (
                        <tr key={`${biz.id}-detail`} className="bg-slate-50">
                          <td colSpan={7} className="px-4 py-4">
                            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                              {/* Contact */}
                              <div className="space-y-2 text-sm">
                                <p className="font-medium text-slate-700">Contact</p>
                                <p className="text-slate-600">{biz.name}</p>
                                {biz.phone && <p className="text-slate-500">{biz.phone}</p>}
                                {biz.email && <p className="text-slate-500">{biz.email}</p>}
                                <div className="flex flex-wrap gap-1.5 pt-1">
                                  {whatsappNumber(biz.phone) && (
                                    <a
                                      href={`https://wa.me/${whatsappNumber(biz.phone)}?text=${encodeURIComponent(outreachMessage(biz))}`}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      onClick={(e) => e.stopPropagation()}
                                      className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-2 py-1 text-xs font-medium text-white hover:bg-emerald-700"
                                      title="Opens WhatsApp with a message tailored to this business's status"
                                    >
                                      <MessageCircle className="h-3 w-3" />
                                      WhatsApp
                                    </a>
                                  )}
                                  {biz.phone && (
                                    <a
                                      href={`tel:${biz.phone}`}
                                      onClick={(e) => e.stopPropagation()}
                                      className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                                    >
                                      <Phone className="h-3 w-3" />
                                      Call
                                    </a>
                                  )}
                                  {biz.email && (
                                    <a
                                      href={`mailto:${biz.email}?subject=${encodeURIComponent("Checking in from SuoOps")}&body=${encodeURIComponent(outreachMessage(biz))}`}
                                      onClick={(e) => e.stopPropagation()}
                                      className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                                    >
                                      <Mail className="h-3 w-3" />
                                      Email
                                    </a>
                                  )}
                                </div>
                                <p className="text-xs text-slate-400">
                                  Joined {new Date(biz.created_at).toLocaleDateString()}
                                </p>
                                {biz.last_login && (
                                  <p className="text-xs text-slate-400">
                                    Last login {timeAgo(biz.last_login)}
                                  </p>
                                )}
                              </div>

                              {/* Revenue Details */}
                              <div className="space-y-2 text-sm">
                                <p className="font-medium text-slate-700">Financials</p>
                                <div className="flex justify-between">
                                  <span className="text-slate-500">Invoiced</span>
                                  <span className="font-semibold text-emerald-700">{formatNaira(biz.total_revenue)}</span>
                                </div>
                                <div className="flex justify-between">
                                  <span className="text-slate-500">Expenses</span>
                                  <span className="font-semibold text-orange-700">{formatNaira(biz.total_expenses)}</span>
                                </div>
                                <div className="flex justify-between border-t border-slate-200 pt-1">
                                  <span className="text-slate-600 font-medium">Net Income</span>
                                  <span className={`font-bold ${biz.net_income >= 0 ? "text-emerald-700" : "text-red-700"}`}>
                                    {formatNaira(biz.net_income)}
                                  </span>
                                </div>
                                <div className="flex justify-between text-xs">
                                  <span className="text-slate-400">Avg. Invoice</span>
                                  <span className="text-slate-600">{formatNaira(biz.avg_invoice_value)}</span>
                                </div>
                              </div>

                              {/* Invoices */}
                              <div className="space-y-2 text-sm">
                                <p className="font-medium text-slate-700">Invoices</p>
                                <div className="flex justify-between">
                                  <span className="text-slate-500">Total</span>
                                  <span className="font-semibold">{biz.invoices_total}</span>
                                </div>
                                <div className="flex justify-between">
                                  <span className="text-emerald-600">Paid</span>
                                  <span className="font-semibold text-emerald-700">{biz.invoices_paid}</span>
                                </div>
                                <div className="flex justify-between">
                                  <span className="text-amber-600">Pending</span>
                                  <span className="font-semibold text-amber-700">{biz.invoices_pending}</span>
                                </div>
                                <div className="flex justify-between">
                                  <span className="text-slate-500">This Month</span>
                                  <span className="font-semibold">{biz.invoices_this_month}</span>
                                </div>
                                <div className="flex justify-between">
                                  <span className="text-slate-500">Customers</span>
                                  <span className="font-semibold">{biz.customers_count}</span>
                                </div>
                              </div>

                              {/* Risk Flags */}
                              <div className="space-y-2 text-sm">
                                <p className="font-medium text-slate-700">Risk Flags</p>
                                {biz.risk_flags.length > 0 ? (
                                  <div className="flex flex-wrap gap-1">
                                    {biz.risk_flags.map((f) => riskFlagBadge(f))}
                                  </div>
                                ) : (
                                  <p className="text-xs text-slate-400">No risk flags</p>
                                )}
                              </div>
                            </div>

                            {token && biz.risk_flags.includes("expense_review") && <ExpenseReview id={biz.id} token={token} />}
                            {/* Invoices drill-down (lazy-loaded on expand) */}
                            <div className="mt-4 border-t border-slate-200 pt-3">
                              <p className="mb-2 text-sm font-medium text-slate-700">Recent invoices</p>
                              {invLoadingId === biz.id ? (
                                <p className="text-xs text-slate-400">Loading invoices…</p>
                              ) : (invoicesById[biz.id]?.length ?? 0) === 0 ? (
                                <p className="text-xs text-slate-400">No invoices yet.</p>
                              ) : (
                                <div className="overflow-x-auto">
                                  <table className="w-full text-xs">
                                    <thead className="text-left text-slate-400">
                                      <tr>
                                        <th className="py-1 pr-3 font-medium">Invoice</th>
                                        <th className="py-1 pr-3 font-medium">Customer</th>
                                        <th className="py-1 pr-3 font-medium text-right">Amount</th>
                                        <th className="py-1 pr-3 font-medium">Status</th>
                                        <th className="py-1 pr-3 font-medium">Via</th>
                                        <th className="py-1 font-medium">Date</th>
                                        {user?.is_super_admin && <th className="py-1 pl-3 font-medium text-right">Action</th>}
                                      </tr>
                                    </thead>
                                    <tbody>
                                      {invoicesById[biz.id]?.map((inv) => (
                                        <tr key={inv.id} className="border-t border-slate-100">
                                          <td className="py-1 pr-3 font-mono text-slate-500">{inv.invoice_id}</td>
                                          <td className="py-1 pr-3 text-slate-600">{inv.customer_name || "—"}</td>
                                          <td className="py-1 pr-3 text-right font-semibold text-slate-800">{formatNaira(inv.amount)}</td>
                                          <td className="py-1 pr-3">{invoiceStatusBadge(inv.status)}</td>
                                          <td className="py-1 pr-3">{paymentMethodBadge(inv.payment_method)}</td>
                                          <td className="py-1 text-slate-400">{new Date(inv.created_at).toLocaleDateString()}</td>
                                          {user?.is_super_admin && (
                                            <td className="py-1 pl-3 text-right">
                                              {inv.status !== "paid" && inv.status !== "cancelled" && inv.invoice_type === "revenue" && (
                                                <button
                                                  onClick={() => forceConfirm(biz.id, inv.invoice_id)}
                                                  className="rounded-md border border-emerald-300 px-1.5 py-0.5 text-[10px] font-medium text-emerald-700 hover:bg-emerald-50"
                                                  title="Verify the payment landed, then mark paid (bypasses the low-trust hold; counts toward GMV)"
                                                >
                                                  Confirm paid
                                                </button>
                                              )}
                                            </td>
                                          )}
                                        </tr>
                                      ))}
                                    </tbody>
                                  </table>
                                </div>
                              )}
                            </div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  ))}
                  {data?.businesses.length === 0 && (
                    <tr>
                      <td colSpan={7} className="px-6 py-12 text-center text-slate-500">
                        No businesses match your filters
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3">
                <p className="text-sm text-slate-500">
                  Showing {((page - 1) * pageSize) + 1}–{Math.min(page * pageSize, data?.total || 0)} of {data?.total || 0}
                </p>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setPage(Math.max(1, page - 1))}
                    disabled={page === 1}
                    className="rounded-lg border border-slate-200 p-2 text-slate-500 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <span className="text-sm font-medium text-slate-700">
                    {page} / {totalPages}
                  </span>
                  <button
                    onClick={() => setPage(Math.min(totalPages, page + 1))}
                    disabled={page === totalPages}
                    className="rounded-lg border border-slate-200 p-2 text-slate-500 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Retention outreach (super-admin) — below the list so the list is the first thing you see */}
      <RetentionPanel />
    </div>
  );
}
