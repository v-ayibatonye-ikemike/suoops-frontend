import { apiClient } from "@/api/client";
import { errorDetail } from "@/features/stays/api";

import type {
  InvoiceContact,
  InvoiceFee,
  JobDetail,
  JobInput,
  JobList,
  JobStatus,
  JobSummary,
  PublicJob,
  PublicQuote,
  QuoteDetail,
  QuoteInput,
  QuoteLine,
  QuoteSummary,
  StaffMember,
} from "./types";

export const jobsKeys = {
  list: (status: string, q: string) => ["jobs", "list", status, q] as const,
  detail: (id: number) => ["jobs", "detail", id] as const,
  photo: (jobId: number, photoId: number) => ["jobs", "photo", jobId, photoId] as const,
  staff: ["jobs", "staff"] as const,
  history: (identifier: string) => ["jobs", "history", identifier] as const,
  quotes: (status: string, jobId?: number) => ["quotes", "list", status, jobId ?? null] as const,
  quote: (id: number) => ["quotes", "detail", id] as const,
  fee: (amount: number) => ["quotes", "fee", amount] as const,
};

// ── Job cards ───────────────────────────────────────────────────

export async function listJobs(status: string, q: string) {
  const { data } = await apiClient.get<JobList>("/jobs", { params: { status, q: q || undefined, limit: 100 } });
  return data;
}

export async function getJob(id: number) {
  const { data } = await apiClient.get<JobDetail>(`/jobs/${id}`);
  return data;
}

export async function createJob(input: JobInput) {
  const { data } = await apiClient.post<JobDetail>("/jobs", input);
  return data;
}

export async function updateJob(id: number, input: Partial<JobInput>) {
  const { data } = await apiClient.patch<JobDetail>(`/jobs/${id}`, input);
  return data;
}

export async function setJobStatus(id: number, status: JobStatus, note?: string, notify = true) {
  const { data } = await apiClient.post<JobDetail>(`/jobs/${id}/status`, { status, note: note || undefined, notify });
  return data;
}

export async function addJobNote(id: number, note: string) {
  const { data } = await apiClient.post<JobDetail>(`/jobs/${id}/notes`, { note });
  return data;
}

export async function addJobPhoto(id: number, photo: string) {
  const { data } = await apiClient.post<{ id: number; photo_ids: number[] }>(`/jobs/${id}/photos`, { photo });
  return data;
}

export async function getJobPhoto(jobId: number, photoId: number) {
  const { data } = await apiClient.get<{ id: number; photo: string; content_type: string }>(
    `/jobs/${jobId}/photos/${photoId}`,
  );
  return `data:${data.content_type};base64,${data.photo}`;
}

export async function deleteJobPhoto(jobId: number, photoId: number) {
  await apiClient.delete(`/jobs/${jobId}/photos/${photoId}`);
}

export async function jobHistory(params: { identifier?: string; phone?: string }) {
  const { data } = await apiClient.get<{ items: JobSummary[] }>("/jobs/history", { params });
  return data.items;
}

export async function listStaff() {
  const { data } = await apiClient.get<{ staff: StaffMember[] }>("/jobs/staff");
  return data.staff;
}

export async function findCustomers(q: string) {
  const { data } = await apiClient.get<{ customers: { name: string; phone: string | null; email: string | null }[] }>(
    "/jobs/customers",
    { params: { q } },
  );
  return data.customers;
}

// ── Quotes ──────────────────────────────────────────────────────

export async function listQuotes(status: string, jobId?: number) {
  const { data } = await apiClient.get<{ items: QuoteSummary[]; total: number }>("/quotes", {
    params: { status, job_id: jobId, limit: 100 },
  });
  return data;
}

export async function getQuote(id: number) {
  const { data } = await apiClient.get<QuoteDetail>(`/quotes/${id}`);
  return data;
}

export async function createQuote(input: QuoteInput) {
  const { data } = await apiClient.post<QuoteDetail>("/quotes", input);
  return data;
}

export async function updateQuote(id: number, input: Partial<QuoteInput>) {
  const { data } = await apiClient.patch<QuoteDetail>(`/quotes/${id}`, input);
  return data;
}

export async function sendQuote(id: number, notify: boolean) {
  const { data } = await apiClient.post<QuoteDetail>(`/quotes/${id}/send`, { notify });
  return data;
}

export async function recordDecision(id: number, decision: "approved" | "declined", note?: string) {
  const { data } = await apiClient.post<QuoteDetail>(`/quotes/${id}/decision`, { decision, note: note || undefined });
  return data;
}

export async function cancelQuote(id: number) {
  const { data } = await apiClient.post<QuoteDetail>(`/quotes/${id}/cancel`, {});
  return data;
}

export interface ConvertInput extends InvoiceContact {
  deposit_amount?: string;
}

/** Every invoice is created through the normal invoice flow, sent to the buyer and charged the SuoOps fee. */
export async function convertQuote(id: number, input: ConvertInput = {}) {
  const { data } = await apiClient.post<
    QuoteDetail & { invoice_id: string; invoice_amount: string; invoice_fee: InvoiceFee }
  >(`/quotes/${id}/invoice`, input);
  return data;
}

export async function invoiceJob(id: number, input: ConvertInput & { lines?: QuoteLine[] } = {}) {
  const { data } = await apiClient.post<JobDetail & { invoice_id: string; invoice_fee: InvoiceFee }>(
    `/jobs/${id}/invoice`,
    input,
  );
  return data;
}

export async function invoiceFee(amount: number) {
  const { data } = await apiClient.get<InvoiceFee>("/quotes/invoice-fee", { params: { amount } });
  return data;
}

// ── Public (customer) ───────────────────────────────────────────

export async function fetchPublicJob(apiBaseUrl: string, token: string): Promise<PublicJob | null> {
  const res = await fetch(`${apiBaseUrl}/public/jobs/${encodeURIComponent(token)}`, { cache: "no-store" });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error("Unable to load this job right now.");
  return (await res.json()) as PublicJob;
}

export async function fetchPublicQuote(apiBaseUrl: string, token: string): Promise<PublicQuote | null> {
  const res = await fetch(`${apiBaseUrl}/public/quotes/${encodeURIComponent(token)}`, { cache: "no-store" });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error("Unable to load this quote right now.");
  return (await res.json()) as PublicQuote;
}

export async function decidePublicQuote(
  apiBaseUrl: string,
  token: string,
  decision: "approve" | "decline",
  note?: string,
): Promise<PublicQuote> {
  const res = await fetch(`${apiBaseUrl}/public/quotes/${encodeURIComponent(token)}/${decision}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ note: note?.trim() || undefined }),
  });
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new Error(errorDetail(body) ?? "Could not save your answer. Please try again.");
  return body as PublicQuote;
}
