"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useAdminAuth } from "../auth-context";

const API = process.env.NEXT_PUBLIC_API_URL || "https://api.suoops.com";
const PAGE_SIZE = 25;
interface Verification {
  id: number;
  user_id: number;
  status: string;
  legal_names: string[];
  business_name: string;
  business_rc: string;
  provider_id: string | null;
  identity_verified_at: string | null;
  identity_expires_at?: string | null;
  cac_checked_at?: string | null;
  cac_registry_status?: "active" | "inactive" | "stale" | "missing";
  cac_status_checked_at?: string | null;
  sole_proprietor_evidence_required?: boolean;
  provider_status?: string | null;
  provider_review?: boolean;
  bank_changed?: boolean;
  reserved_kobo: number;
}
interface Evidence {
  authority: boolean; owners: boolean; sole: boolean; noCharge: boolean; reference: string;
}
const emptyEvidence: Evidence = { authority: false, owners: false, sole: false, noCharge: false, reference: "" };
const registryLabels = {
  active: "Active registration confirmed",
  inactive: "Inactive — approval blocked",
  stale: "Status expired — merchant must recheck",
  missing: "No status on file — merchant must recheck",
};
function identityCurrent(row: Verification) {
  return Boolean(row.identity_verified_at && row.identity_expires_at
    && Date.parse(row.identity_expires_at) > Date.now() && !row.provider_review);
}
function confirmed(row: Verification, proof: Evidence) {
  return row.status === "review" && identityCurrent(row) && !row.bank_changed && !row.reserved_kobo
    && typeof row.sole_proprietor_evidence_required === "boolean"
    && (!row.sole_proprietor_evidence_required || proof.sole)
    && (!row.business_rc || (row.cac_registry_status === "active" && proof.authority && proof.owners));
}

async function requireSuccess(response: Response) {
  if (response.ok) return;
  const payload: { detail?: unknown; error?: { message?: string } } = await response.json();
  throw new Error(typeof payload.detail === "string" ? payload.detail
    : payload.error?.message || `Merchant verification request failed (${response.status}).`);
}

export default function MerchantVerificationsPage() {
  const { user, authFetch } = useAdminAuth();
  const [status, setStatus] = useState<"pending" | "approved" | "rejected">("pending");
  const [page, setPage] = useState(0);
  const [data, setData] = useState<{ total: number; items: Verification[] } | null>(null);
  const [evidence, setEvidence] = useState<Record<number, Evidence>>({});
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const sequence = useRef(0);
  const load = useCallback(async () => {
    const request = ++sequence.current;
    setLoading(true);
    setError(null);
    setData(null);
    try {
      const response = await authFetch(
        `${API}/admin/merchant-verifications?status=${status}&skip=${page * PAGE_SIZE}&limit=${PAGE_SIZE}`,
      );
      await requireSuccess(response);
      const result: { total: number; items: Verification[] } = await response.json();
      if (request === sequence.current) setData(result);
    } catch (failure) {
      console.error("Could not load merchant verification reviews", failure);
      if (request === sequence.current) setError(failure instanceof Error ? failure.message : "Could not load reviews.");
    } finally {
      if (request === sequence.current) setLoading(false);
    }
  }, [authFetch, page, status]);
  useEffect(() => { if (user?.is_super_admin) void load(); }, [load, user?.is_super_admin]);

  function update(id: number, patch: Partial<Evidence>) {
    setEvidence((current) => ({ ...current, [id]: { ...(current[id] ?? emptyEvidence), ...patch } }));
  }
  async function decide(row: Verification, action: "approve" | "reject" | "release") {
    const proof = evidence[row.id] ?? emptyEvidence;
    if (proof.reference.trim().length < 10) {
      setError("Enter an auditable support-ticket or provider confirmation reference (at least 10 characters).");
      return;
    }
    if (action === "approve" && !confirmed(row, proof)) {
      setError("Resolve the outstanding identity, business evidence or payout issues before approving.");
      return;
    }
    if (action === "release" && !proof.noCharge) {
      setError("Obtain the provider's explicit no-session/no-charge confirmation before releasing a reservation.");
      return;
    }
    setSaving(row.id);
    setError(null);
    setNotice(null);
    try {
      const release = action === "release";
      const response = await authFetch(
        `${API}/admin/merchant-verifications/${row.id}${release ? "/release-reservation" : ""}`,
        {
          method: release ? "POST" : "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(release ? {
            provider_no_charge_confirmed: true, evidence_reference: proof.reference.trim(),
          } : {
            approve: action === "approve",
            business_authority_confirmed: proof.authority,
            ownership_structure_confirmed: proof.owners,
            sole_proprietor_confirmed: row.sole_proprietor_evidence_required === true && proof.sole,
            evidence_reference: proof.reference.trim(),
          }),
        },
      );
      await requireSuccess(response);
      setNotice(release ? "Unconfirmed reservation released. Merchant verification remains rejected."
        : `Merchant verification ${action === "approve" ? "approved" : "rejected"}.`);
      update(row.id, emptyEvidence);
      await load();
    } catch (failure) {
      console.error("Could not save merchant verification review", failure);
      setError(failure instanceof Error ? failure.message : "Could not save review.");
    } finally {
      setSaving(null);
    }
  }

  if (!user) return null;
  if (!user.is_super_admin) return <p role="alert">Only platform super-admins may review merchant verification.</p>;
  return <div className="space-y-5">
    <header>
      <h1 className="text-2xl font-bold">Merchant Verification</h1>
      <p className="mt-2 text-sm text-slate-600">
        Review only what the providers haven&apos;t established. SuoOps rechecks Ninja identity and Paystack
        account-name matching on approval. Record evidence references only, not ID numbers or biometric images.
      </p>
    </header>
    <div className="flex items-center gap-3">
      <label htmlFor="merchant-review-status">Review status</label>
      <select id="merchant-review-status" className="rounded border p-2" value={status} disabled={saving !== null}
        onChange={(event) => {
          const value = event.target.value;
          if (value === "pending" || value === "approved" || value === "rejected") { setStatus(value); setPage(0); }
        }}>
        <option value="pending">Pending</option><option value="approved">Approved</option><option value="rejected">Rejected</option>
      </select>
      <button disabled={loading || saving !== null} onClick={() => { void load(); }}>Refresh</button>
    </div>
    {error && <p role="alert" className="rounded bg-rose-50 p-3 text-rose-800">{error}</p>}
    {notice && <p role="status" className="rounded bg-emerald-50 p-3 text-emerald-800">{notice}</p>}
    {loading && <p role="status">Loading merchant verifications...</p>}
    {data?.items.map((row) => {
      const proof = evidence[row.id] ?? emptyEvidence;
      const valid = proof.reference.trim().length >= 10;
      return <section key={row.id} className="space-y-3 rounded-lg border bg-white p-4">
        <h2 className="font-semibold">{row.business_rc ? `${row.business_name} - ${row.business_rc}` : "Personal identity only"}</h2>
        <p>Merchant {row.user_id} | {row.legal_names.join(" ")} | {row.status}</p>
        {row.provider_review && <p className="text-amber-900">Provider review required. Resolve the identity result before approving this merchant.</p>}
        {row.bank_changed && <p className="text-amber-900">Registration or payout details changed. Ask the merchant to resubmit for review.</p>}
        <div className="rounded-lg bg-slate-50 p-4">
          <h3 className="font-semibold">Automated checks</h3>
          <dl className="mt-2 grid gap-3 text-sm sm:grid-cols-3">
            <div>
              <dt className="font-medium">Identity · Ninja</dt>
              <dd>{identityCurrent(row) ? "Verified" : row.provider_review ? "Provider review required" : "No current biometric proof"}</dd>
              {row.identity_verified_at && <dd>{new Date(row.identity_verified_at).toLocaleString()}</dd>}
            </div>
            {row.business_rc && <div>
              <dt className="font-medium">Registration · FastCAC</dt>
              <dd>{row.cac_checked_at ? "Registered name and number matched" : "No matching lookup on file"}</dd>
              <dd>{registryLabels[row.cac_registry_status ?? "missing"]}</dd>
              {row.cac_status_checked_at && <dd>Checked {new Date(row.cac_status_checked_at).toLocaleString()}</dd>}
            </div>}
            <div>
              <dt className="font-medium">Payout account · Paystack</dt>
              <dd>{row.bank_changed ? "Changed since submission" : "Account name rechecked on approval"}</dd>
            </div>
          </dl>
          <p className="mt-3 break-all text-xs text-slate-600">Ninja reference: {row.provider_id ?? "Not assigned"}</p>
        </div>
        <label className="block text-sm">Evidence ticket / provider confirmation reference
          <input value={proof.reference} minLength={10} maxLength={200} className="ml-2 rounded border p-2"
            onChange={(event) => update(row.id, { reference: event.target.value })} />
        </label>
        {row.reserved_kobo > 0 && ["initializing", "rejected", "cancelled", "expired"].includes(row.status) ? <>
          <p className="text-sm">Reserved: NGN {(row.reserved_kobo / 100).toFixed(2)}.
            Reconcile the reference with Ninja before release. A timeout alone is not no-charge proof.</p>
          <label className="block text-sm"><input type="checkbox" checked={proof.noCharge}
            onChange={(event) => update(row.id, { noCharge: event.target.checked })} />
            Ninja explicitly confirmed no submitted/billable session; evidence is retained in the referenced ticket.
          </label>
          <button disabled={saving !== null || !valid || !proof.noCharge}
            onClick={() => { void decide(row, "release"); }} className="rounded border px-3 py-2">
            Release unconfirmed reservation
          </button>
        </> : <>
          {row.status === "review" && identityCurrent(row) && !row.bank_changed && (row.business_rc || row.sole_proprietor_evidence_required) && <fieldset className="space-y-2 rounded-lg border border-amber-200 bg-amber-50 p-4">
          <legend className="px-1 font-semibold">Evidence still needed</legend>
          {row.business_rc && <>
          <label className="block text-sm"><input type="checkbox" checked={proof.authority}
            onChange={(event) => update(row.id, { authority: event.target.checked })} /> Verified person is authorised to represent this business.</label>
          <label className="block text-sm"><input type="checkbox" checked={proof.owners}
            onChange={(event) => update(row.id, { owners: event.target.checked })} /> Current official records confirm directors and beneficial owners or sole proprietor. Evidence is in the referenced ticket.</label>
          </>}
          {row.sole_proprietor_evidence_required && <label className="block text-sm"><input type="checkbox" checked={proof.sole}
            onChange={event => update(row.id, { sole: event.target.checked })} /> For a personal bank account only: official records confirm the verified individual is the sole proprietor, not a partner.</label>}
          </fieldset>}
          <div className="flex gap-3">
            {row.status === "review" && <button disabled={saving !== null || !valid || !confirmed(row, proof)}
              onClick={() => { void decide(row, "approve"); }} className="rounded bg-emerald-700 px-3 py-2 text-white disabled:opacity-50">Approve merchant</button>}
            {row.status !== "rejected" && <button disabled={saving !== null || !valid} onClick={() => { void decide(row, "reject"); }}
              className="rounded border border-rose-300 px-3 py-2 text-rose-800 disabled:opacity-50">{row.status === "approved" ? "Revoke approval" : "Reject attempt"}</button>}
          </div>
        </>}
      </section>;
    })}
    {data?.total === 0 && <p>No {status} merchant verifications.</p>}
    <div className="flex items-center gap-3">
      <button disabled={page === 0 || loading || saving !== null} onClick={() => setPage((value) => value - 1)}>Previous</button>
      <span>Page {page + 1}</span>
      <button disabled={!data || (page + 1) * PAGE_SIZE >= data.total || loading || saving !== null}
        onClick={() => setPage((value) => value + 1)}>Next</button>
    </div>
  </div>;
}
