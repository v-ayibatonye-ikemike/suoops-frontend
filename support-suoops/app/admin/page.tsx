"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Users,
  Ticket,
  FileText,
  TrendingUp,
  Clock,
  AlertCircle,
  CheckCircle,
  ArrowUpRight,
} from "lucide-react";
import { useAdminAuth } from "./auth-context";

interface DashboardStats {
  users: {
    total: number;
    verified: number;
    whatsapp_connected?: number;
    registered_today: number;
    registered_this_week: number;
    active_last_30_days: number;
    online_payments_enabled: number;
    storefronts_enabled: number;
    storefronts_live: number;
  };
  tickets: {
    total_tickets: number;
    open_tickets: number;
    in_progress_tickets: number;
    resolved_tickets: number;
    tickets_today: number;
    tickets_this_week: number;
    avg_response_time_hours: number | null;
  };
  invoices: {
    total: number;
    this_month: number;
    paid: number;
  };
  revenue: {
    this_month: number;
    gmv_this_month: number;
  };
}

interface RecentTicket {
  id: number;
  name: string;
  subject: string;
  status: string;
  priority: string;
  created_at: string;
}

/** Format Naira with M/k suffixes (e.g. ₦70.4M, ₦42.9k) — avoids "₦70365k". */
function fmtNaira(amount: number): string {
  if (amount >= 1_000_000) return `₦${(amount / 1_000_000).toFixed(1)}M`;
  if (amount >= 1_000) return `₦${(amount / 1_000).toFixed(1)}k`;
  return `₦${amount.toLocaleString()}`;
}

function StatCard({
  title,
  value,
  subtitle,
  icon: Icon,
  trend,
  href,
}: {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: React.ElementType;
  trend?: { value: number; label: string };
  href?: string;
}) {
  const content = (
    <div className={`h-full rounded-xl border border-slate-200 bg-white p-5 ${href ? "hover:border-emerald-400 transition-colors" : ""}`}>
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm font-medium text-slate-500">{title}</p>
          <p className="mt-2 text-3xl font-bold text-slate-900">{value}</p>
          {subtitle && (
            <p className="mt-1 text-sm text-slate-500">{subtitle}</p>
          )}
          {trend && (
            <p className="mt-2 flex items-center text-sm text-emerald-600">
              <TrendingUp className="h-4 w-4 mr-1" />
              +{trend.value} {trend.label}
            </p>
          )}
        </div>
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-50">
          <Icon className="h-6 w-6 text-emerald-600" />
        </div>
      </div>
      {href && (
        <div className="mt-4 pt-4 border-t border-slate-100">
          <span className="text-sm text-emerald-600 flex items-center">
            View all <ArrowUpRight className="h-4 w-4 ml-1" />
          </span>
        </div>
      )}
    </div>
  );

  if (href) {
    return <Link href={href}>{content}</Link>;
  }
  return content;
}

function TicketStatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    open: "bg-yellow-100 text-yellow-700",
    in_progress: "bg-blue-100 text-blue-700",
    waiting: "bg-purple-100 text-purple-700",
    resolved: "bg-green-100 text-green-700",
    closed: "bg-slate-100 text-slate-700",
  };

  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${
        styles[status] || styles.open
      }`}
    >
      {status.replace("_", " ")}
    </span>
  );
}

function PriorityBadge({ priority }: { priority: string }) {
  const styles: Record<string, string> = {
    low: "bg-slate-100 text-slate-600",
    medium: "bg-blue-100 text-blue-600",
    high: "bg-orange-100 text-orange-600",
    urgent: "bg-red-100 text-red-600",
  };

  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${
        styles[priority] || styles.medium
      }`}
    >
      {priority}
    </span>
  );
}

export default function AdminDashboard() {
  const { token, authFetch } = useAdminAuth();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [summary, setSummary] = useState<{
    commission: number;
    gmv: number;
    top_invoicers?: { id: number; name: string | null; business_name: string | null; invoices: number; invoiced_amount: number; paid_amount: number }[];
  } | null>(null);
  const [recentTickets, setRecentTickets] = useState<RecentTicket[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function fetchData() {
      if (!token) return;

      try {
        const apiUrl = process.env.NEXT_PUBLIC_API_URL || "https://api.suoops.com";
        
        // Fetch dashboard stats
        const statsRes = await authFetch(`${apiUrl}/support/admin/dashboard`);
        
        // authFetch auto-redirects to login on 401, so just return
        if (statsRes.status === 401) return;
        if (!statsRes.ok) throw new Error("Failed to fetch stats");
        const statsData = await statsRes.json();
        setStats(statsData);

        // Commission/GMV from the SHARED source of truth so the Dashboard and
        // the Platform Metrics page always agree (this month).
        const sumRes = await authFetch(`${apiUrl}/admin/metrics/summary?period=month`);
        if (sumRes.ok) setSummary(await sumRes.json());

        // Fetch recent tickets
        const ticketsRes = await authFetch(`${apiUrl}/support/admin/tickets?limit=5`);
        
        if (ticketsRes.ok) {
          const ticketsData = await ticketsRes.json();
          setRecentTickets(ticketsData);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load data");
      } finally {
        setIsLoading(false);
      }
    }

    fetchData();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-emerald-600 border-t-transparent" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-lg bg-red-50 border border-red-200 p-6 text-center">
        <AlertCircle className="h-8 w-8 text-red-500 mx-auto mb-2" />
        <p className="text-red-700">{error}</p>
      </div>
    );
  }

  const enabled = stats?.users.storefronts_enabled;
  const live = stats?.users.storefronts_live;
  const hidden = enabled != null && live != null ? enabled - live : null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Operations overview</h1>
      </div>

      <section className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5">
        <div>
          <h2 className="font-semibold text-slate-900">Storefront search</h2>
          <p className="mt-1 text-sm text-slate-600">
            {hidden === null ? "Visibility data unavailable" : (
              <><strong className="text-slate-900">{live} of {enabled}</strong> enabled stores appear in search.
                {hidden > 0 && <span className="font-medium text-amber-800"> {hidden} not listed.</span>}
              </>
            )}
          </p>
        </div>
        <Link href="/admin/storefronts" className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-emerald-800">
          Review visibility <ArrowUpRight className="h-4 w-4" />
        </Link>
      </section>

      {/* Stats Grid */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Total Users"
          value={stats?.users.total || 0}
          subtitle={`${stats?.users.active_last_30_days || 0} active`}
          icon={Users}
          trend={stats?.users.registered_this_week ? { value: stats.users.registered_this_week, label: "this week" } : undefined}
          href="/admin/users"
        />
        <StatCard
          title="Open Tickets"
          value={stats?.tickets.open_tickets || 0}
          subtitle={`${stats?.tickets.in_progress_tickets || 0} in progress`}
          icon={Ticket}
          href="/admin/tickets"
        />
        <StatCard
          title="Invoices This Month"
          value={stats?.invoices.this_month || 0}
          subtitle={`${stats?.invoices.paid || 0} paid total`}
          icon={FileText}
        />
        <StatCard
          title="Commission This Month"
          value={fmtNaira(summary?.commission ?? stats?.revenue.this_month ?? 0)}
          subtitle={summary ? `${fmtNaira(summary.gmv)} GMV this month` : "GMV unavailable"}
          icon={TrendingUp}
          href="/admin/metrics"
        />
      </div>

      {/* Secondary Stats */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <h3 className="text-sm font-medium text-slate-500 mb-4">Feature Adoption</h3>
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm text-slate-600">Online payments enabled</span>
              <span className="text-sm font-semibold text-slate-900">
                {stats?.users.online_payments_enabled || 0}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-slate-600">Storefronts enabled</span>
              <span className="text-sm font-semibold text-slate-900">
                {enabled ?? "—"}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-slate-600">Verified users</span>
              <span className="text-sm font-semibold text-slate-900">
                {stats?.users.verified || 0}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-slate-600">WhatsApp connected</span>
              <span className="text-sm font-semibold text-slate-900">
                {stats?.users.whatsapp_connected ?? "—"}
              </span>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <h3 className="text-sm font-medium text-slate-500 mb-4">Ticket Stats</h3>
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-sm text-slate-600">
                <AlertCircle className="h-4 w-4 text-yellow-500" /> Open
              </span>
              <span className="text-sm font-semibold text-slate-900">
                {stats?.tickets.open_tickets || 0}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-sm text-slate-600">
                <Clock className="h-4 w-4 text-blue-500" /> In Progress
              </span>
              <span className="text-sm font-semibold text-slate-900">
                {stats?.tickets.in_progress_tickets || 0}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-sm text-slate-600">
                <CheckCircle className="h-4 w-4 text-green-500" /> Resolved
              </span>
              <span className="text-sm font-semibold text-slate-900">
                {stats?.tickets.resolved_tickets || 0}
              </span>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <h3 className="text-sm font-medium text-slate-500 mb-4">Today&apos;s Activity</h3>
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm text-slate-600">New Users</span>
              <span className="text-sm font-semibold text-slate-900">
                {stats?.users.registered_today || 0}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-slate-600">New Tickets</span>
              <span className="text-sm font-semibold text-slate-900">
                {stats?.tickets.tickets_today || 0}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-slate-600">Avg Response Time</span>
              <span className="text-sm font-semibold text-slate-900">
                {stats?.tickets.avg_response_time_hours
                  ? `${stats.tickets.avg_response_time_hours}h`
                  : "—"}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Top Invoicers (this month) */}
      <div className="rounded-xl border border-slate-200 bg-white">
        <div className="flex items-center justify-between p-6 border-b border-slate-200">
          <h3 className="text-lg font-semibold text-slate-900">Top Invoicers This Month</h3>
          <Link href="/admin/metrics" className="text-sm text-emerald-600 hover:text-emerald-700">
            Filter by period →
          </Link>
        </div>
        <div className="divide-y divide-slate-100">
          {!summary?.top_invoicers?.length ? (
            <div className="p-6 text-center text-slate-500">No invoices created this month yet</div>
          ) : (
            summary.top_invoicers.slice(0, 5).map((t, i) => (
              <div key={t.id} className="flex items-center justify-between p-4">
                <div className="flex items-center gap-3">
                  <span className="w-5 text-sm text-slate-400">{i + 1}</span>
                  <div>
                    <p className="font-medium text-slate-900">{t.business_name || t.name || `User #${t.id}`}</p>
                    <p className="text-xs text-slate-500">{fmtNaira(t.invoiced_amount)} invoiced · {fmtNaira(t.paid_amount)} paid</p>
                  </div>
                </div>
                <span className="text-sm font-semibold text-slate-900">{t.invoices.toLocaleString()} invoices</span>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Recent Tickets */}
      <div className="rounded-xl border border-slate-200 bg-white">
        <div className="flex items-center justify-between p-6 border-b border-slate-200">
          <h3 className="text-lg font-semibold text-slate-900">Recent Tickets</h3>
          <Link
            href="/admin/tickets"
            className="text-sm text-emerald-600 hover:text-emerald-700"
          >
            View all →
          </Link>
        </div>
        <div className="divide-y divide-slate-100">
          {recentTickets.length === 0 ? (
            <div className="p-6 text-center text-slate-500">
              No tickets yet
            </div>
          ) : (
            recentTickets.map((ticket) => (
              <Link
                key={ticket.id}
                href={`/admin/tickets/${ticket.id}`}
                className="flex items-center justify-between p-4 hover:bg-slate-50 transition-colors"
              >
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium text-slate-900 truncate">
                      #{ticket.id}
                    </span>
                    <TicketStatusBadge status={ticket.status} />
                    <PriorityBadge priority={ticket.priority} />
                  </div>
                  <p className="text-sm text-slate-600 truncate mt-1">
                    {ticket.subject}
                  </p>
                  <p className="text-xs text-slate-400 mt-1">
                    {ticket.name} •{" "}
                    {new Date(ticket.created_at).toLocaleDateString()}
                  </p>
                </div>
                <ArrowUpRight className="h-4 w-4 text-slate-400 shrink-0" />
              </Link>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
