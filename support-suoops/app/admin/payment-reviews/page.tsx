"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useAdminAuth } from "../auth-context";

const API = process.env.NEXT_PUBLIC_API_URL || "https://api.suoops.com";
const PAGE_SIZE = 25;
type ReviewStatus = "pending" | "approved" | "rejected";

interface PaymentReview {
  invoice_id: string;
  issuer_id: number;
  business_name: string;
  amount: string;
  currency: string;
  paid_at: string | null;
  payment_review_reason: string | null;
  payment_review_note: string | null;
  payment_reviewed_at: string | null;
  payment_reviewed_by_admin_id: number | null;
  confirmed_by_user_id: number | null;
}

interface ReviewList {
  total: number;
  items: PaymentReview[];
}

async function requireSuccess(response: Response) {
  if (response.ok) return;
  const payload: { detail?: unknown; error?: { message?: string } } = await response.json();
  throw new Error(
    typeof payload.detail === "string" ? payload.detail
      : payload.error?.message || `Payment review request failed (${response.status}).`,
  );
}

export default function PaymentReviewsPage() {
  const { user, authFetch } = useAdminAuth();
  const [status, setStatus] = useState<ReviewStatus>("pending");
  const [page, setPage] = useState(0);
  const [data, setData] = useState<ReviewList | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const loadSequence = useRef(0);

  const load = useCallback(async () => {
    const sequence = ++loadSequence.current;
    setLoading(true);
    setError(null);
    setData(null);
    try {
      const response = await authFetch(
        `${API}/admin/payment-reviews?status=${status}&skip=${page * PAGE_SIZE}&limit=${PAGE_SIZE}`,
      );
      await requireSuccess(response);
      const result: ReviewList = await response.json();
      if (sequence === loadSequence.current) setData(result);
    } catch (failure) {
      console.error("Could not load payment reviews", failure);
      if (sequence === loadSequence.current) {
        setError(failure instanceof Error ? failure.message : "Could not load payment reviews.");
      }
    } finally {
      if (sequence === loadSequence.current) setLoading(false);
    }
  }, [authFetch, page, status]);

  useEffect(() => {
    if (user?.is_super_admin) void load();
  }, [load, user?.is_super_admin]);

  async function decide(invoiceId: string, decision: "approved" | "rejected") {
    const note = notes[invoiceId]?.trim() ?? "";
    if (note.length < 3) {
      setError("Add a review note explaining the evidence checked and your decision.");
      return;
    }
    setSaving(invoiceId);
    setError(null);
    setNotice(null);
    try {
      const response = await authFetch(`${API}/admin/invoices/${encodeURIComponent(invoiceId)}/payment-review`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ decision, note }),
      });
      await requireSuccess(response);
      setNotice(`Review ${decision} for ${invoiceId}. The merchant's paid record is unchanged.`);
      await load();
    } catch (failure) {
      console.error("Could not save payment review", failure);
      setError(failure instanceof Error ? failure.message : "Could not save payment review.");
    } finally {
      setSaving(null);
    }
  }

  if (!user) return null;
  if (!user.is_super_admin) return <p role="alert">A super-admin must review these payment confirmations.</p>;

  return (
    <div className="space-y-5">
      <header>
        <h1 className="text-2xl font-bold">Payment Reviews</h1>
        <p className="mt-2 text-sm text-slate-600">
          Businesses record payments themselves. Review selected confirmations separately.
          Pending and rejected reviews do not contribute to platform payment-volume metrics.
          Approve only after checking supporting payment evidence; rejecting a review does not undo merchant bookkeeping.
        </p>
      </header>
      <div className="flex flex-wrap items-center gap-3">
        <label htmlFor="review-status">Review status</label>
        <select id="review-status" value={status} disabled={saving !== null} onChange={(event) => {
          const next = event.target.value;
          if (next === "pending" || next === "approved" || next === "rejected") {
            setStatus(next);
            setPage(0);
          }
        }} className="rounded border p-2">
          <option value="pending">Pending</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
        </select>
        <button onClick={() => { void load(); }} disabled={loading || saving !== null} className="rounded border px-3 py-2">Refresh</button>
      </div>
      {error && <p role="alert" className="rounded bg-rose-50 p-3 text-rose-800">{error}</p>}
      {notice && <p role="status" className="rounded bg-emerald-50 p-3 text-emerald-800">{notice}</p>}
      {loading && <p role="status">Loading payment reviews...</p>}
      {data && <p>{data.total} {status} review{data.total === 1 ? "" : "s"}</p>}
      {data?.items.map((review) => (
        <section key={review.invoice_id} className="space-y-3 rounded-lg border bg-white p-4">
          <h2 className="font-semibold">{review.business_name} - {review.invoice_id}</h2>
          <p>{review.currency} {Number(review.amount).toLocaleString()} | Confirmed by user {review.confirmed_by_user_id ?? "unknown"}</p>
          <p className="text-sm">{review.payment_review_reason}</p>
          {review.paid_at && <p className="text-sm">Merchant confirmation: {new Date(review.paid_at).toLocaleString()}</p>}
          {review.payment_review_note && <p className="text-sm">Review note: {review.payment_review_note}</p>}
          {review.payment_reviewed_at && (
            <p className="text-sm">Reviewed by admin {review.payment_reviewed_by_admin_id ?? "unknown"} on {new Date(review.payment_reviewed_at).toLocaleString()}</p>
          )}
          {status === "pending" && (
            <>
              <label htmlFor={`note-${review.invoice_id}`} className="block text-sm font-medium">Evidence checked and review decision</label>
              <textarea id={`note-${review.invoice_id}`} maxLength={1000} value={notes[review.invoice_id] ?? ""}
                onChange={(event) => setNotes((current) => ({ ...current, [review.invoice_id]: event.target.value }))}
                className="w-full rounded border p-2" />
              <div className="flex gap-3">
                <button disabled={saving !== null || (notes[review.invoice_id]?.trim().length ?? 0) < 3}
                  onClick={() => { void decide(review.invoice_id, "approved"); }}
                  className="rounded bg-emerald-700 px-3 py-2 text-white">Approve review</button>
                <button disabled={saving !== null || (notes[review.invoice_id]?.trim().length ?? 0) < 3}
                  onClick={() => { void decide(review.invoice_id, "rejected"); }}
                  className="rounded border border-rose-300 px-3 py-2 text-rose-800">Reject review</button>
              </div>
            </>
          )}
        </section>
      ))}
      {data?.total === 0 && <p>No {status} payment reviews.</p>}
      <div className="flex items-center gap-3">
        <button disabled={page === 0 || loading || saving !== null} onClick={() => setPage((current) => current - 1)}>Previous</button>
        <span>Page {page + 1}</span>
        <button disabled={!data || (page + 1) * PAGE_SIZE >= data.total || loading || saving !== null}
          onClick={() => setPage((current) => current + 1)}>Next</button>
      </div>
    </div>
  );
}
