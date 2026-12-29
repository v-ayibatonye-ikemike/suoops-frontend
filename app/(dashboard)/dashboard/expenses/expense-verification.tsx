import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/api/client";
import { getApiErrorMessage } from "@/api/errors";
import type { components } from "@/api/types.generated";
import { Button } from "@/components/ui/button";
import { invalidateSalesQueries } from "@/features/invoices/invalidate-sales-queries";

export type Expense = components["schemas"]["ExpenseOut"] & {
  verification_status: "draft" | "flagged" | "evidence_submitted" | "supplier_confirmed" | "payment_verified" | null;
  verification_reason: string | null;
  is_draft: boolean;
  linked_invoice_id?: string | null;
};

export const CATEGORIES = [
  { value: "rent", label: "Rent" },
  { value: "utilities", label: "Utilities" },
  { value: "data_internet", label: "Data/Internet" },
  { value: "transport", label: "Transport" },
  { value: "supplies", label: "Supplies" },
  { value: "equipment", label: "Equipment" },
  { value: "marketing", label: "Marketing" },
  { value: "professional_fees", label: "Professional Fees" },
  { value: "staff_wages", label: "Staff Wages" },
  { value: "maintenance", label: "Maintenance" },
  { value: "other", label: "Other" },
];

const input = "mt-1 block min-h-11 w-full min-w-0 rounded border bg-white px-2 py-2";
const imageTypes = ["image/jpeg", "image/png", "image/webp"];

export function ExpenseVerification({ expense }: { expense: Expense }) {
  const client = useQueryClient();
  const [open, setOpen] = useState(false);
  const [file, setFile] = useState<File>();
  const status = expense.verification_status;
  const pending = status === "evidence_submitted";
  const updateExpense = (updated: Expense) => {
    client.setQueriesData<Expense[]>({ queryKey: ["expenses"] }, rows =>
      rows?.map(row => row.id === expense.id ? updated : row)
    );
  };
  const submit = useMutation({
    mutationFn: async (form: FormData) => {
      if (!file || !imageTypes.includes(file.type) || file.size >= 10 * 1024 * 1024) {
        throw new Error("Choose a JPG, PNG or WEBP image under 10 MB.");
      }
      const field = (name: string) => String(form.get(name) ?? "").trim();
      const details = {
        merchant: field("merchant"),
        description: field("description"),
        category: field("category"),
        expense_date: field("expense_date"),
      };
      const body = new FormData();
      body.append("file", file);
      body.append("reference", field("reference"));
      body.append("supplier_email", field("supplier_email"));
      const path = `/expenses/${expense.id}`;
      const changed = Object.entries(details).some(([key, value]) => expense[key as keyof typeof details] !== value);
      if (changed) {
        try {
          const { data } = await apiClient.put<Expense>(path, details);
          if (!data.is_draft) return data;
          updateExpense(data);
        } catch (error) {
          throw new Error(getApiErrorMessage(error, "Could not save details. Check them and try again."));
        }
      }
      try {
        return (await apiClient.post<Expense>(`${path}/evidence`, body)).data;
      } catch (error) {
        throw new Error(getApiErrorMessage(error, "Could not submit evidence. Please try again."));
      }
    },
    onSuccess: (updated) => {
      updateExpense(updated);
      invalidateSalesQueries(client);
      setOpen(updated.is_draft && updated.verification_status !== "evidence_submitted");
    },
  });

  if (!expense.is_draft) {
    if (status === "flagged") return <p className="text-sm text-amber-900">Flagged for review · Included in totals. {expense.verification_reason}</p>;
    if (status === "supplier_confirmed") return <p className="text-sm text-emerald-800">Supplier confirmed · Included in totals. Not bank verified.</p>;
    if (status === "payment_verified") return <p className="text-sm text-emerald-800">Payment verified · Included in totals.</p>;
    return null;
  }

  return (
    <div className="mt-2 space-y-1 rounded bg-amber-50 p-3 text-sm">
      <div role="status" className="text-amber-950">
        <p className="font-semibold">Draft · Not included in totals</p>
        {pending && <p>Evidence submitted. Awaiting supplier confirmation by email.</p>}
        {status === "flagged" && <p>Flagged for review. Check the details and evidence.</p>}
        {expense.verification_reason && <p>{expense.verification_reason}</p>}
      </div>
      <Button type="button" size="sm" variant="outline" aria-expanded={open}
        onClick={() => setOpen(!open)} disabled={submit.isPending}>
        {open ? "Hide form" : pending || status === "flagged" ? "Resubmit evidence" : "Add evidence"}
      </Button>
      {open && (
        <form onSubmit={e => { e.preventDefault(); submit.mutate(new FormData(e.currentTarget)); }}>
          <fieldset disabled={submit.isPending} className="grid min-w-0 gap-3 pt-2 sm:grid-cols-2">
            <label>Merchant<input className={input} name="merchant" defaultValue={expense.merchant ?? ""} required pattern=".*\S.*" /></label>
            <label>Description<input className={input} name="description" defaultValue={expense.description ?? ""} required pattern=".*\S.*" /></label>
            <label>Category<select className={input} name="category" defaultValue={expense.category ?? ""} required>
              <option value="">Choose category</option>
              {CATEGORIES.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
            </select></label>
            <label>Expense date<input className={input} name="expense_date" type="date" defaultValue={expense.expense_date ?? ""} required /></label>
            <label>Payment reference<input className={input} name="reference" required pattern=".*\S.*" /></label>
            <label>Supplier email<input className={input} name="supplier_email" type="email" required /></label>
            <label className="min-w-0 sm:col-span-2">Clear receipt (JPG, PNG or WEBP, under 10 MB)
              <input className={input} type="file" accept={imageTypes.join(",")} required onChange={e => setFile(e.target.files?.[0])} />
            </label>
            <p className="sm:col-span-2">Show the supplier name, amount, payment reference and date. Show the supplier email too, except for SuoOps payments (INVPAY-…), where it must match the seller’s email on the sale.</p>
            <p className="sm:col-span-2">If checks pass, we’ll email the supplier. All drafts need supplier confirmation to count in totals. This isn’t bank verification.</p>
            {submit.isError && <p role="alert" className="text-red-800 sm:col-span-2">{submit.error.message}</p>}
            {submit.data?.is_draft && submit.data.verification_status !== "evidence_submitted" && (
              <p role="alert" className="text-red-800 sm:col-span-2">{submit.data.verification_reason || "Still a draft. Check the receipt and details, then retry."}</p>
            )}
            <Button type="submit">{submit.isPending ? "Submitting…" : "Submit evidence"}</Button>
          </fieldset>
        </form>
      )}
    </div>
  );
}
