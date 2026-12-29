"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useBusinessWorkflow } from "@/features/dashboard/business-workflows";
import { useNextStep } from "@/features/next-steps/next-step-provider";
import { apiClient } from "@/api/client";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardContent } from "@/components/ui/card";
import { StatCard } from "@/components/ui/stat-card";
import { useCurrency } from "@/hooks/use-currency";
import { MessageCircle, Plus, Trash2 } from "lucide-react";
import { invalidateSalesQueries } from "@/features/invoices/invalidate-sales-queries";
import { OrderLinkPicker } from "@/features/invoices/order-link-picker";
import { CATEGORIES, ExpenseVerification, type Expense } from "./expense-verification";

interface ExpenseStats {
  total_expenses: number;
  total_revenue: number;
  actual_profit: number;
  expense_to_revenue_ratio: number;
}

export default function ExpensesPage() {
  const searchParams = useSearchParams();
  const requestedExpenseId = Number(searchParams.get("expense_id"));
  const expenseId = Number.isSafeInteger(requestedExpenseId) && requestedExpenseId > 0 ? requestedExpenseId : null;
  const queryClient = useQueryClient();
  const { complete } = useBusinessWorkflow();
  const { completed } = useNextStep();
  const now = new Date();
  const [showForm, setShowForm] = useState(expenseId === null);
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  
  const [form, setForm] = useState({
    amount: "",
    expense_date: now.toISOString().split("T")[0],
    category: "other",
    description: "",
    merchant: "",
    linked_invoice_id: null as string | null,
  });

  const { data: expenses, isLoading: expensesLoading, error: expensesError, refetch: retryExpenses, isFetching: expensesFetching } = useQuery<Expense[]>({
    queryKey: ["expenses", year, month, expenseId],
    queryFn: async () => {
      if (expenseId !== null) return [(await apiClient.get<Expense>(`/expenses/${expenseId}`)).data];
      const start = `${year}-${String(month).padStart(2, "0")}-01`;
      const end = `${year}-${String(month).padStart(2, "0")}-${new Date(year, month, 0).getDate()}`;
      const response = await apiClient.get<Expense[]>("/expenses/", {
        params: { 
          start_date: start, 
          end_date: end,
          limit: 200,
        } 
      });
      if (!Array.isArray(response.data)) throw new Error("Invalid expense list response");
      return response.data;
    },
  });

  const { data: stats, error: statsError, refetch: retryStats, isFetching: statsFetching } = useQuery<ExpenseStats>({
    queryKey: ["expenseStats", year, month],
    queryFn: async () => {
      return (await apiClient.get("/expenses/stats/overview", {
        params: { period_type: "month", year, month },
      })).data;
    },
  });

  const createExpense = useMutation({
    mutationFn: async (data: typeof form) => {
      return (await apiClient.post<Expense>("/expenses/", {
        amount: parseFloat(data.amount),
        expense_date: data.expense_date,
        category: data.category,
        merchant: data.merchant,
        description: data.description,
        ...(data.linked_invoice_id ? { linked_invoice_id: data.linked_invoice_id } : {}),
      })).data;
    },
    onSuccess: (saved) => {
      invalidateSalesQueries(queryClient);
      if (!saved.is_draft) {
        complete("save-expense");
        completed("expense_added");
      } else setShowForm(false);
      setForm({ amount: "", expense_date: now.toISOString().split("T")[0], category: "other", description: "", merchant: "", linked_invoice_id: null });
    },
  });

  const deleteExpense = useMutation({
    mutationFn: async (expenseId: number) => (await apiClient.delete(`/expenses/${expenseId}`)).data,
    onSuccess: (_, id) => {
      if (createExpense.data?.id === id) createExpense.reset();
      invalidateSalesQueries(queryClient);
    },
  });

  const { formatWhole, symbol } = useCurrency();
  const catLabel = (c: string) => CATEGORIES.find(x => x.value === c)?.label || c;
  const created = createExpense.data;
  const visibleCreated = expenses?.find(row => row.id === created?.id);

  return (
    <div className="mx-auto max-w-7xl space-y-4 px-4 py-6 sm:space-y-6 sm:px-6 lg:px-8">
      {expenseId !== null && <p className="rounded-lg border border-brand-border p-3 text-sm">
        Showing linked expense #{expenseId}. Summary figures follow the selected month.{" "}
        <Link href="/dashboard/expenses" className="font-semibold underline">Show all expenses</Link>
      </p>}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold sm:text-3xl">Expenses</h1>
          <p className="mt-1 text-sm text-slate-600">Record a business cost or review spending by month.</p>
        </div>
        <div className="flex w-full gap-2 sm:w-auto">
          <a
            href="https://wa.me/2348106865807?text=Expense%20%E2%82%A65000%20for%20transport"
            target="_blank"
            rel="noreferrer"
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-md border border-emerald-200 bg-white px-4 py-2 text-sm font-medium text-emerald-700 hover:bg-emerald-50 sm:flex-none"
          >
            <MessageCircle className="h-4 w-4" />
            Add on WhatsApp
          </a>
          <Button aria-expanded={showForm} onClick={() => setShowForm(!showForm)} className="min-h-11 flex-1 gap-2 sm:flex-none">
            <Plus className="h-4 w-4" />
            {showForm ? "Close form" : "Quick add"}
          </Button>
        </div>
      </div>

      {/* Period Selector */}
      <Card>
        <CardContent className="px-4 pt-4 sm:px-6 sm:pt-6">
          <div className="flex flex-wrap gap-3 sm:gap-4">
            <select aria-label="Expense year" className="flex-1 rounded border px-3 py-2 text-sm sm:flex-none sm:text-base" value={year} onChange={(e) => setYear(Number(e.target.value))}>
              {Array.from({ length: Math.max(now.getFullYear(), 2026) - 2024 + 1 }, (_, index) => 2024 + index).map(y => <option key={y} value={y}>{y}</option>)}
            </select>
            <select aria-label="Expense month" className="flex-1 rounded border px-3 py-2 text-sm sm:flex-none sm:text-base" value={month} onChange={(e) => setMonth(Number(e.target.value))}>
              {Array.from({ length: 12 }, (_, i) => i + 1).map(m => (
                <option key={m} value={m}>{new Date(2025, m - 1).toLocaleString("default", { month: "long" })}</option>
              ))}
            </select>
          </div>
        </CardContent>
      </Card>

      {/* Stats */}
      {statsError && <div className="rounded-lg bg-red-50 p-4">
        <p role="alert" className="text-sm text-red-800">Could not load expense totals.</p>
        <button type="button" disabled={statsFetching} onClick={() => void retryStats()} className="min-h-11 text-sm font-semibold text-brand-teal underline">Retry totals</button>
      </div>}
      {stats && !statsError && (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-4">
          <StatCard label="Total Expenses" value={formatWhole(stats.total_expenses)} />
          <StatCard label="Total Revenue" value={formatWhole(stats.total_revenue)} />
          <StatCard
            label="Actual Profit"
            value={formatWhole(stats.actual_profit)}
            className={stats.actual_profit >= 0 ? "text-green-600" : "text-red-600"}
          />
          <StatCard label="Expense Ratio" value={`${stats.expense_to_revenue_ratio.toFixed(1)}%`} />
        </div>
      )}

      {/* Add Form */}
      {showForm && (
        <Card>
          <CardHeader className="px-4 sm:px-6">
            <h3 className="text-lg font-semibold sm:text-xl">Quick add expense</h3>
            <p className="mt-1 text-sm text-gray-600">Expenses of ₦500,000 or more and suspected split purchases start as drafts. They won’t count in totals until confirmed.</p>
          </CardHeader>
          <CardContent className="px-4 sm:px-6">
            <form onSubmit={(e) => { e.preventDefault(); createExpense.mutate(form); }} className="space-y-4">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <div>
                  <label htmlFor="expense-amount" className="block text-sm font-medium mb-1">Amount ({symbol}) *</label>
                  <input
                    id="expense-amount"
                    type="number"
                    step="0.01"
                    min="0.01"
                    className="w-full border rounded px-3 py-2"
                    value={form.amount}
                    onChange={(e) => setForm({ ...form, amount: e.target.value })}
                    placeholder="5,000"
                    required
                  />
                </div>
                <div>
                  <label htmlFor="expense-description" className="block text-sm font-medium mb-1">What was it for?</label>
                  <input id="expense-description" type="text" className="w-full border rounded px-3 py-2" placeholder="Transport, data, supplies..." value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
                </div>
                <div>
                  <label htmlFor="expense-category" className="block text-sm font-medium mb-1">Category *</label>
                  <select id="expense-category" className="w-full border rounded px-3 py-2" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                    {CATEGORIES.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
                  </select>
                </div>
              </div>
              <details className="rounded-md border border-gray-200 px-3 py-2">
                <summary className="cursor-pointer text-sm font-medium text-gray-600">Date and merchant</summary>
                <div className="mt-3 grid grid-cols-1 gap-4 md:grid-cols-2">
                  <div>
                    <label htmlFor="expense-date" className="block text-sm font-medium mb-1">Date *</label>
                    <input id="expense-date" type="date" className="w-full border rounded px-3 py-2" value={form.expense_date} onChange={(e) => setForm({ ...form, expense_date: e.target.value })} required />
                  </div>
                  <div>
                    <label htmlFor="expense-merchant" className="block text-sm font-medium mb-1">Merchant</label>
                    <input id="expense-merchant" type="text" className="w-full border rounded px-3 py-2" placeholder="Optional" value={form.merchant} onChange={(e) => setForm({ ...form, merchant: e.target.value })} />
                  </div>
                </div>
              </details>
              <OrderLinkPicker value={form.linked_invoice_id} onChange={(linked) => setForm({ ...form, linked_invoice_id: linked })} />
              {createExpense.isError && <p role="alert" className="text-sm text-red-800">Could not save this expense. Please try again.</p>}
              <div className="flex gap-2 justify-end">
                <Button type="button" onClick={() => setShowForm(false)}>Cancel</Button>
                <Button type="submit" disabled={createExpense.isPending} className="gap-2">
                  <Plus className="h-4 w-4" />
                  {createExpense.isPending ? "Saving..." : Number(form.amount) >= 500_000 ? "Save draft" : "Save expense"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {created?.is_draft && (!visibleCreated || (visibleCreated.is_draft && visibleCreated.verification_status !== "evidence_submitted")) && (
        <p role="status" className="rounded bg-amber-50 p-3 text-sm">
          Saved as a draft, not included in totals.{" "}
          <Link className="font-semibold underline" href={visibleCreated ? `#expense-${created.id}` : `/dashboard/expenses?expense_id=${created.id}`}>
            Add evidence for expense #{created.id}
          </Link>
        </p>
      )}

      {/* Expense List */}
      <Card>
        <CardHeader><h3 className="text-xl font-semibold">Recent Expenses</h3></CardHeader>
        <CardContent>
          {deleteExpense.isError && <p role="alert" className="mb-3 text-sm text-red-800">Could not delete this expense. Please try again.</p>}
          {expensesError ? (
            <div className="py-6">
              <p role="alert" className="text-sm text-red-800">Could not load expenses. Your records have not been changed.</p>
              <button type="button" disabled={expensesFetching} onClick={() => void retryExpenses()} className="mt-2 min-h-11 text-sm font-semibold text-brand-teal underline">Retry expenses</button>
            </div>
          ) : expensesLoading ? (
            <p role="status" className="py-6 text-sm text-brand-textMuted">Loading expenses...</p>
          ) : expenses && expenses.length > 0 ? (
            <div className="space-y-2">
              {expenses.map((exp) => (
                <div key={exp.id} id={`expense-${exp.id}`} className="grid scroll-mt-24 grid-cols-[minmax(0,1fr)_auto] items-start gap-x-1 p-3 border rounded hover:bg-gray-50">
                  <div className="break-words">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs text-gray-500">Expense #{exp.id}</span>
                      <span className="font-medium">{formatWhole(Number(exp.amount))}</span>
                      {exp.category && <span className="text-xs bg-gray-200 px-2 py-1 rounded">{catLabel(exp.category)}</span>}
                      {exp.possible_duplicate || (exp.record_status === "flagged" && !exp.verification_status) ? (
                        <span className="rounded bg-red-100 px-2 py-1 text-xs text-red-800">Possible duplicate</span>
                      ) : exp.verification_status || exp.is_draft ? null : exp.record_status === "documented" ? (
                        <span className="rounded bg-emerald-100 px-2 py-1 text-xs text-emerald-800">Receipt attached</span>
                      ) : (
                        <span className="rounded bg-amber-100 px-2 py-1 text-xs text-amber-800">Self-reported</span>
                      )}
                    </div>
                    {exp.description && <p className="text-sm text-gray-600 mt-1">{exp.description}</p>}
                    {exp.merchant && <p className="text-xs text-gray-500">@ {exp.merchant}</p>}
                    {exp.linked_invoice_id && <p className="text-xs text-gray-500">
                      For order <Link className="font-semibold underline" href={`/dashboard/invoices/${encodeURIComponent(exp.linked_invoice_id)}`}>{exp.linked_invoice_id}</Link>
                    </p>}
                    <p className="text-xs text-gray-500 mt-1">
                      {exp.expense_date && new Date(`${exp.expense_date}T00:00:00`).toLocaleDateString()} {exp.channel && `• via ${exp.channel}`}
                    </p>
                  </div>
                  <Button aria-label="Delete expense" title="Delete expense" onClick={() => confirm("Delete this expense?") && deleteExpense.mutate(exp.id)} disabled={deleteExpense.isPending}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                  <div className="col-span-2 break-words">
                    <ExpenseVerification expense={exp} />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="py-10 text-center">
              <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50">
                <span className="text-2xl">💸</span>
              </div>
              <h3 className="text-base font-semibold text-gray-800">No expenses for this period</h3>
              <p className="mt-2 text-sm text-gray-500 max-w-md mx-auto">
                Track your spending to see real profit &amp; get accurate tax reports.
              </p>
              <div className="mt-4 grid gap-3 sm:grid-cols-2 max-w-md mx-auto text-left">
                <div className="rounded-lg border border-emerald-100 bg-emerald-50/50 p-3">
                  <p className="text-xs font-semibold text-emerald-800 mb-1">📱 Via WhatsApp</p>
                  <p className="text-xs text-emerald-700 font-mono">&quot;Expense: ₦5,000 for transport&quot;</p>
                </div>
                <div className="rounded-lg border border-blue-100 bg-blue-50/50 p-3">
                  <p className="text-xs font-semibold text-blue-800 mb-1">📝 Via Dashboard</p>
                  <p className="text-xs text-blue-700">Tap &quot;Quick add&quot; above to log one</p>
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
