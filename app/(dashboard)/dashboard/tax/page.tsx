"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { apiClient } from "@/api/client";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardContent } from "@/components/ui/card";
import { StatCard } from "@/components/ui/stat-card";
import toast from "react-hot-toast";
import { useCurrency } from "@/hooks/use-currency";
import TaxProfileSettings from "./tax-profile-settings";

interface ComplianceSummary {
  business_size: string;
}

type TaxPeriodType = "day" | "week" | "month" | "year";

interface GenerateReportParams {
  period_type: TaxPeriodType;
  year: number;
  basis: "paid" | "all";
  force: boolean;
  month?: number;
  day?: number;
  week?: number;
}

interface MonthlyReport {
  id: number;
  period_type: TaxPeriodType;
  period_label: string;
  start_date: string | null;
  end_date: string | null;
  year: number;
  month: number | null;
  total_revenue: number;
  total_expenses: number;
  documented_expenses: number;
  self_reported_expenses: number;
  flagged_expenses: number;
  cogs_amount: number;
  assessable_profit: number;
  levy_amount: number;
  pit_amount: number;
  cit_amount: number;
  vat_collected: number;
  taxable_sales: number;
  zero_rated_sales: number;
  exempt_sales: number;
  pdf_url: string | null;
  basis: string;
  user_plan: string; // free, starter, pro
  is_vat_eligible: boolean; // PRO plan
  is_cit_eligible: boolean; // PRO plan
  pit_band_info: string; // e.g., "15% band (₦800K-₦3M)"
  alerts: Array<{
    type: string;
    severity: "info" | "warning" | "error";
    message: string;
  }>;
  annual_revenue_estimate: number;
  debug_info?: {
    total_invoices_in_period: number;
    paid_invoices: number;
    non_refunded_invoices: number;
    invoices_counted_for_basis: number;
    calculated_revenue: number;
    top_5_invoices: Array<{
      invoice_id: string;
      amount: number;
      status: string;
      created_at: string | null;
    }>;
  };
}

interface ExpenseRecord {
  id: number;
  amount: number;
  expense_date: string;
  merchant: string | null;
  receipt_url: string | null;
  record_status: "self_reported" | "documented" | "flagged";
  created_at: string;
}

export default function TaxPage() {
  const now = new Date();

  const { formatWhole } = useCurrency();



  // Period type state
  const [periodType, setPeriodType] = useState<TaxPeriodType>("month");
  const [reportMonth, setReportMonth] = useState(now.getMonth() || 12);
  const [reportYear, setReportYear] = useState(
    now.getMonth() === 0 ? now.getFullYear() - 1 : now.getFullYear()
  );
  const [reportDay, setReportDay] = useState(1);
  const [reportWeek, setReportWeek] = useState(1);
  const [basis, setBasis] = useState<"paid" | "all">("paid");
  const selectedDay = Math.min(reportDay, new Date(reportYear, reportMonth, 0).getDate());

  const { data: compliance } = useQuery<ComplianceSummary>({
    queryKey: ["taxCompliance"],
    queryFn: async () => (await apiClient.get("/tax/compliance")).data,
  });

  const { data: report, isFetching: reportLoading, error: reportError, refetch: retryReport } = useQuery<MonthlyReport>({
    queryKey: [
      "taxReport",
      periodType,
      reportYear,
      reportMonth,
      selectedDay,
      reportWeek,
      basis,
    ],
    queryFn: async () => {
      const params: GenerateReportParams = {
        period_type: periodType,
        year: reportYear,
        basis,
        force: true,
      };
      if (periodType === "month") {
        params.month = reportMonth;
      } else if (periodType === "day") {
        params.month = reportMonth;
        params.day = selectedDay;
      } else if (periodType === "week") {
        params.week = reportWeek;
      }
      // year period only needs year parameter
      return (await apiClient.post(`/tax/reports/generate`, null, { params }))
        .data;
    },
    refetchOnWindowFocus: false,
  });

  // Fetch expense records for the SAME period the report covers, so the
  // itemized "Recorded Expenses" list reconciles with the report's Expenses
  // total. GET /invoices/ returns a paginated envelope { items, total, ... },
  // so we read `.items` (not the raw body). Only paid expenses are counted —
  // matching the tax computation (compute_expenses_by_date_range).
  const { data: expenses, error: expensesError, refetch: retryExpenses } = useQuery<ExpenseRecord[]>({
    queryKey: ["taxExpenses", report?.start_date, report?.end_date],
    enabled: !!report?.start_date && !!report?.end_date,
    queryFn: async () => {
      const response = await apiClient.get<ExpenseRecord[]>(
        "/expenses/",
        {
          params: {
            start_date: report!.start_date,
            end_date: report!.end_date,
            limit: 200,
          },
        }
      );
      return Array.isArray(response.data) ? response.data : [];
    },
  });

  const handleDownload = async () => {
    if (!report || !report.id) return;
    const confirmed = window.confirm(
      "I confirm these records are accurate and supported where required. SuoOps organizes your records but does not certify expenses or provide tax advice."
    );
    if (!confirmed) return;
    try {
      const res = await apiClient.get(`/tax/reports/${report.id}/download`);
      if (res.data.pdf_url) {
        window.open(res.data.pdf_url, "_blank");
      } else {
        toast.error("PDF not available. Please try again.");
      }
    } catch {
      toast.error("Failed to download report. Please try again.");
    }
  };

  return (
    <div className="min-h-screen">
      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-10 text-brand-text">
        <div className="mb-6 sm:mb-10 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold text-brand-text">Tax confidence as you earn</h1>
            <p className="mt-1 text-sm text-brand-textMuted">
              Based on your income so far. Updates as invoices are paid.
            </p>
          </div>
          <Link
            href="/dashboard/expenses"
            className="inline-flex items-center justify-center rounded-lg bg-brand-jade px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-teal w-full sm:w-auto text-center"
          >
            💸 Manage Expenses
          </Link>
        </div>


        {/* Business Size - Simple indicator for all plans */}
        {compliance && (
          <div className="mb-6 sm:mb-8">
            <StatCard
              label="Business Size"
              value={compliance.business_size.toUpperCase()}
              icon="🏢"
            />
            <p className="mt-2 text-xs text-brand-textMuted">
              Small businesses (≤₦100M annual turnover) are exempt from CIT under NTA 2025.
            </p>
          </div>
        )}

        {/* Tax Profile Settings — VAT status, business type, registration */}
        <TaxProfileSettings />

        <Card className="mb-6 sm:mb-8">
          <CardHeader className="border-b border-brand-border/60 px-4 sm:px-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
              <h2 className="text-lg font-semibold text-brand-text sm:text-[22px]">
                Tax Report - {report?.period_label}
              </h2>
              <div className="flex flex-wrap items-center gap-2">
                {/* Period Type Selector */}
                <select
                  aria-label="Tax report period"
                  value={periodType}
                  onChange={(e) =>
                    setPeriodType(e.target.value as TaxPeriodType)
                  }
                  className="rounded-lg border border-brand-border bg-white px-3 py-1.5 text-sm text-brand-text focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/20"
                >
                  <option value="day">Daily</option>
                  <option value="week">Weekly</option>
                  <option value="month">Monthly</option>
                  <option value="year">Yearly</option>
                </select>

                {/* Year Selector (for all period types) */}
                <select
                  aria-label="Tax report year"
                  value={reportYear}
                  onChange={(e) => setReportYear(Number(e.target.value))}
                  className="rounded-lg border border-brand-border bg-white px-3 py-1.5 text-sm text-brand-text focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/20"
                >
                  {[reportYear - 1, reportYear, reportYear + 1].map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>

                {/* Month Selector (for month and day periods) */}
                {(periodType === "month" || periodType === "day") && (
                  <select
                    aria-label="Tax report month"
                    value={reportMonth}
                    onChange={(e) => setReportMonth(Number(e.target.value))}
                    className="rounded-lg border border-brand-border bg-white px-3 py-1.5 text-sm text-brand-text focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/20"
                  >
                    {Array.from({ length: 12 }, (_, i) => (
                      <option key={i + 1} value={i + 1}>
                        {new Date(2000, i).toLocaleString("default", {
                          month: "short",
                        })}
                      </option>
                    ))}
                  </select>
                )}

                {/* Day Selector (for day period) */}
                {periodType === "day" && (
                  <select
                    aria-label="Tax report day"
                    value={selectedDay}
                    onChange={(e) => setReportDay(Number(e.target.value))}
                    className="rounded-lg border border-brand-border bg-white px-3 py-1.5 text-sm text-brand-text focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/20"
                  >
                    {Array.from({ length: new Date(reportYear, reportMonth, 0).getDate() }, (_, i) => (
                      <option key={i + 1} value={i + 1}>
                        {i + 1}
                      </option>
                    ))}
                  </select>
                )}

                {/* Week Selector (for week period) */}
                {periodType === "week" && (
                  <select
                    aria-label="Tax report week"
                    value={reportWeek}
                    onChange={(e) => setReportWeek(Number(e.target.value))}
                    className="rounded-lg border border-brand-border bg-white px-3 py-1.5 text-sm text-brand-text focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/20"
                  >
                    {Array.from({ length: 53 }, (_, i) => (
                      <option key={i + 1} value={i + 1}>
                        Week {i + 1}
                      </option>
                    ))}
                  </select>
                )}

                {/* Basis Selector */}
                <div className="flex overflow-hidden rounded-lg border border-brand-border">
                  {(["paid", "all"] as const).map((opt) => (
                    <button
                      key={opt}
                      aria-pressed={basis === opt}
                      onClick={() => setBasis(opt)}
                      className={`px-3 py-1.5 text-xs font-semibold uppercase tracking-wide transition-colors ${
                        basis === opt
                          ? "bg-brand-primary text-white"
                          : "bg-white text-brand-text"
                      }`}
                    >
                      {opt === "paid" ? "Paid" : "All"}
                    </button>
                  ))}
                </div>
                <Button
                  size="sm"
                  onClick={handleDownload}
                  disabled={reportLoading || !report?.id}
                >
                  Download
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent className="pt-6">
            {reportError ? (
              <div>
                <p role="alert" className="text-sm text-red-800">Could not load this tax report. Tax totals are not confirmed.</p>
                <button type="button" disabled={reportLoading} onClick={() => void retryReport()} className="min-h-11 text-sm font-semibold text-brand-teal underline">Retry tax report</button>
              </div>
            ) : reportLoading ? (
              <div className="flex justify-center py-8">
                <div className="h-8 w-8 animate-spin rounded-full border-4 border-brand-border border-t-brand-primary" />
              </div>
            ) : report ? (
              <>
                {/* Plan-specific alerts */}
                {report.alerts && report.alerts.length > 0 && (
                  <div className="mb-6 space-y-3">
                    {report.alerts.map((alert, idx) => (
                      <div
                        key={idx}
                        className={`rounded-lg border p-4 ${
                          alert.severity === "warning"
                            ? "border-yellow-300 bg-yellow-50"
                            : alert.severity === "error"
                            ? "border-red-300 bg-red-50"
                            : "border-blue-300 bg-blue-50"
                        }`}
                      >
                        <p
                          className={`text-sm ${
                            alert.severity === "warning"
                              ? "text-yellow-800"
                              : alert.severity === "error"
                              ? "text-red-800"
                              : "text-blue-800"
                          }`}
                        >
                          {alert.severity === "warning"
                            ? "⚠️ "
                            : alert.severity === "error"
                            ? "❌ "
                            : "ℹ️ "}
                          {alert.message}
                        </p>
                      </div>
                    ))}
                  </div>
                )}

                {/* PIT Band Information */}
                {report.pit_band_info && (
                  <div className="mb-6 rounded-lg border border-brand-border bg-gradient-to-r from-purple-50 to-blue-50 p-4">
                    <p className="text-sm font-medium text-gray-700">
                      <strong>Tax Band:</strong> {report.pit_band_info}
                    </p>
                    <p className="mt-2 text-xs text-gray-600">
                      💡 This shows your estimated Personal Income Tax (PIT) band based on your profit.
                      Small businesses under ₦100M annual turnover are exempt from Company Income Tax (CIT) per NTA 2025.
                    </p>
                  </div>
                )}

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {/* Core tax fields - Revenue, Expenses, Profit, PIT */}
                  {[
                    { label: "Revenue", value: report.total_revenue || 0 },
                    { label: "Expenses", value: report.total_expenses || 0 },
                    { label: "Profit", value: report.assessable_profit },
                    { label: "Estimated Income Tax (PIT)", value: report.pit_amount },
                  ].map((item) => (
                    <div
                      key={item.label}
                      className="rounded-xl border border-brand-border bg-brand-background p-4"
                    >
                      <p className="text-sm font-medium text-brand-textMuted">
                        {item.label}
                      </p>
                      <p className="mt-2 text-2xl font-semibold text-brand-primary">
                        {formatWhole(item.value || 0)}
                      </p>
                    </div>
                  ))}

                  {/* VAT Collected - Simple display for businesses that charge VAT */}
                  {report.vat_collected > 0 && (
                    <div className="rounded-xl border border-brand-border bg-brand-background p-4">
                      <p className="text-sm font-medium text-brand-textMuted">
                        VAT Collected
                      </p>
                      <p className="mt-2 text-2xl font-semibold text-brand-primary">
                        {formatWhole(report.vat_collected || 0)}
                      </p>
                      <p className="mt-1 text-xs text-brand-textMuted">
                        7.5% of taxable sales
                      </p>
                    </div>
                  )}

                  {/* CIT - Company Income Tax for registered businesses */}
                  <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
                    <p className="text-sm font-medium text-amber-700">
                      Company Tax (CIT)
                    </p>
                    <p className="mt-2 text-2xl font-semibold text-amber-800">
                      {formatWhole(report.cit_amount || 0)}
                    </p>
                    <p className="mt-1 text-xs text-amber-600">
                      {report.annual_revenue_estimate <= 100_000_000
                        ? "Small (≤₦100M): Exempt"
                        : report.annual_revenue_estimate <= 250_000_000
                        ? "Medium (₦100M-₦250M): 20%"
                        : "Large (>₦250M): 30%"}
                    </p>
                  </div>
                </div>

                {/* Invoice Breakdown - Shows invoice counts for transparency */}
                {report.debug_info && (
                  <div className="mt-6 rounded-lg border border-gray-200 bg-gray-50 p-4">
                    <p className="mb-3 text-sm font-semibold text-gray-700">
                      📊 Invoice Breakdown
                    </p>
                    <div className="grid gap-2 text-xs text-gray-600 sm:grid-cols-2 lg:grid-cols-4">
                      <div>
                        <strong>Total invoices in period:</strong>{" "}
                        {report.debug_info.total_invoices_in_period}
                      </div>
                      <div>
                        <strong>Paid invoices:</strong>{" "}
                        {report.debug_info.paid_invoices}
                      </div>
                      <div>
                        <strong>Non-refunded:</strong>{" "}
                        {report.debug_info.non_refunded_invoices}
                      </div>
                      <div>
                        <strong>Counted for &quot;{report.basis}&quot;:</strong>{" "}
                        {report.debug_info.invoices_counted_for_basis}
                      </div>
                    </div>
                    <div className="mt-2 text-xs text-gray-600">
                      <strong>Calculated Revenue:</strong>{" "}
                      {formatWhole(report.debug_info.calculated_revenue || 0)}
                    </div>
                    {report.debug_info.top_5_invoices?.length > 0 && (
                      <div className="mt-3">
                        <p className="mb-1 text-xs font-medium text-gray-700">
                          Top 5 Invoices by Amount:
                        </p>
                        <div className="overflow-x-auto">
                          <table className="w-full text-xs">
                            <thead>
                              <tr className="border-b text-left text-gray-500">
                                <th className="pb-1 pr-4">Invoice ID</th>
                                <th className="pb-1 pr-4">Amount</th>
                                <th className="pb-1 pr-4">Status</th>
                                <th className="pb-1">Created</th>
                              </tr>
                            </thead>
                            <tbody>
                              {report.debug_info.top_5_invoices.map((inv) => (
                                <tr key={inv.invoice_id} className="border-b border-gray-100">
                                  <td className="py-1 pr-4 font-mono">{inv.invoice_id}</td>
                                  <td className="py-1 pr-4">{formatWhole(inv.amount || 0)}</td>
                                  <td className="py-1 pr-4">{inv.status}</td>
                                  <td className="py-1">
                                    {inv.created_at
                                      ? new Date(inv.created_at).toLocaleDateString()
                                      : "-"}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </>
            ) : null}
          </CardContent>
        </Card>

        {/* Recorded Expenses */}
        <Card className="mt-6 sm:mt-8">
          <CardHeader className="border-b border-brand-border/60 px-4 sm:px-6">
            <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
              <h2 className="text-lg font-semibold text-brand-text">
                Recorded Expenses{report?.period_label ? ` — ${report.period_label}` : ""}
              </h2>
              {report && (
                <div className="text-right text-sm text-brand-textMuted">
                  <div>Total: {formatWhole(report.total_expenses || 0)}</div>
                  <div className="text-xs">
                    Receipt attached {formatWhole(report.documented_expenses || 0)} · Self-reported {formatWhole(report.self_reported_expenses || 0)} · Flagged {formatWhole(report.flagged_expenses || 0)}
                  </div>
                </div>
              )}
            </div>
          </CardHeader>
          <CardContent className="pt-4 sm:pt-6 px-4 sm:px-6">
            {expensesError ? (
              <div>
                <p role="alert" className="text-sm text-red-800">Could not load the expenses for this report.</p>
                <button type="button" onClick={() => void retryExpenses()} className="min-h-11 text-sm font-semibold text-brand-teal underline">Retry report expenses</button>
              </div>
            ) : !expenses ? <p role="status" className="py-6 text-sm text-brand-textMuted">{reportError ? "Expenses are unavailable until the report is loaded." : "Loading report expenses..."}</p> : expenses.length > 0 ? (
              <div className="space-y-3">
                {expenses.map((exp) => (
                  <div
                    key={exp.id}
                    className="flex items-center justify-between rounded-lg border border-brand-border bg-brand-background p-3"
                  >
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-brand-text">
                          {formatWhole(typeof exp.amount === "string" ? parseFloat(exp.amount) : exp.amount)}
                        </span>
                        <span className={`rounded px-2 py-0.5 text-xs ${
                          exp.record_status === "flagged"
                            ? "bg-red-100 text-red-700"
                            : exp.record_status === "documented"
                              ? "bg-green-100 text-green-700"
                              : "bg-amber-100 text-amber-700"
                        }`}>
                          {exp.record_status === "flagged" ? "Possible duplicate" : exp.record_status === "documented" ? "Receipt attached" : "Self-reported"}
                        </span>
                      </div>
                      <p className="text-sm text-brand-textMuted">
                        {exp.merchant || "Unknown Vendor"}
                      </p>
                      <p className="text-xs text-brand-textMuted">
                        {new Date(exp.expense_date || exp.created_at).toLocaleDateString()}
                      </p>
                    </div>
                    {exp.receipt_url && (
                      <a
                        href={exp.receipt_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-sm text-brand-primary hover:underline"
                      >
                        View
                      </a>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-6">
                <p className="text-sm text-brand-textMuted">
                  No expenses recorded for this period.
                </p>
                <Link
                  href="/dashboard/expenses"
                  className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-brand-jadeText hover:text-brand-teal transition"
                >
                  💸 Add expenses on the Expenses page →
                </Link>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
