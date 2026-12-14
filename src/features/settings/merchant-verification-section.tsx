"use client";

import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { MerchantBadge } from "@/components/merchant-badge";
import {
  cancelMerchantIdentity, getMerchantVerification, refreshMerchantIdentity,
  startMerchantIdentity, submitBusinessReview, verificationSummary, verifyMerchantCAC,
} from "@/api/merchant-verification";

function customerCopy(text: string) {
  return text.replace(/fastcac/gi, "CAC").replace(/ninja/gi, "identity verification");
}

function message(error: unknown): string {
  const response = error as { response?: { data?: { detail?: unknown; error?: { message?: string } } } };
  const data = response?.response?.data;
  return customerCopy(typeof data?.detail === "string" ? data.detail
    : data?.error?.message || "Verification could not be confirmed. Refresh the status before trying again.");
}

function naira(kobo: number): string {
  return new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN" }).format(kobo / 100);
}

export function MerchantVerificationSection() {
  const cache = useQueryClient();
  const [rc, setRc] = useState("");
  const [first, setFirst] = useState("");
  const [last, setLast] = useState("");
  const [reference, setReference] = useState<string | null>(null);
  const status = useQuery({
    queryKey: ["merchantVerification"], queryFn: getMerchantVerification, retry: false,
    refetchOnWindowFocus: true,
  });
  const invalidate = () => { void cache.invalidateQueries(); };
  const cac = useMutation({
    mutationFn: (refresh: boolean) => {
      if (!status.data?.cac_available) throw new Error("Registration checks are unavailable.");
      const number = refresh ? status.data.registered_rc : rc.trim();
      if (!number) throw new Error("A CAC registration number is required.");
      return verifyMerchantCAC({
        rc_number: number, consent: true, expected_fee_kobo: status.data.cac_fee_kobo,
        ...(refresh && { refresh_status: true }),
      });
    },
    onSuccess: (result) => {
      if (result.cac_registry_status === "inactive") {
        toast.error(`FastCAC reports that the registration is inactive. ${result.charged_kobo
          ? `${naira(result.charged_kobo)} charged for the exact registration match.` : "No new charge."}`);
        invalidate();
        return;
      }
      toast.success(result.charged_kobo
        ? `CAC registration confirmed. ${naira(result.charged_kobo)} charged.`
        : "CAC registration already confirmed. No new charge.");
      invalidate();
    },
    onError: (error) => { toast.error(message(error)); invalidate(); },
  });
  const identity = useMutation({
    mutationFn: () => {
      if (!status.data?.available) throw new Error("Identity checks are unavailable.");
      const requestReference = reference && status.data.reference !== reference ? reference : crypto.randomUUID();
      setReference(requestReference);
      return startMerchantIdentity({
        ...(!status.data.business_verified && { identity_only: true }),
        first_name: first.trim(), last_name: last.trim(), reference: requestReference,
        consent: true, expected_fee_kobo: status.data.identity_fee_kobo,
      });
    },
    onSuccess: invalidate,
    onError: (error) => { toast.error(message(error)); invalidate(); },
  });
  const refresh = useMutation({
    mutationFn: refreshMerchantIdentity,
    onSuccess: (result) => {
      cache.setQueryData(["merchantVerification"], result);
      invalidate();
    },
    onError: (error) => toast.error(message(error)),
  });
  const review = useMutation({
    mutationFn: submitBusinessReview,
    onSuccess: () => { toast.success("Business submitted for review."); invalidate(); },
    onError: (error) => { toast.error(message(error)); invalidate(); },
  });
  const cancel = useMutation({
    mutationFn: cancelMerchantIdentity,
    onSuccess: () => { setReference(null); invalidate(); },
    onError: (error) => toast.error(message(error)),
  });
  const busy = cac.isPending || identity.isPending || refresh.isPending || cancel.isPending || review.isPending;
  const data = status.data;
  const lastSync = useRef<{ reference: string; time: number } | null>(null);
  const sync = refresh.mutate;
  const pendingReference = data?.status === "pending" || data?.provider_review ? data.reference : null;
  useEffect(() => {
    if (!pendingReference || busy) return;
    const check = () => {
      if (document.hidden) return;
      const last = lastSync.current;
      if (last?.reference === pendingReference && Date.now() - last.time < 15000) return;
      lastSync.current = { reference: pendingReference, time: Date.now() };
      sync();
    };
    if (lastSync.current?.reference !== pendingReference) check();
    window.addEventListener("focus", check);
    document.addEventListener("visibilitychange", check);
    return () => {
      window.removeEventListener("focus", check);
      document.removeEventListener("visibilitychange", check);
    };
  }, [pendingReference, busy, sync]);
  const mismatch = data?.cac_mismatch || (data?.business_verified && !data.business_matches);
  const unfinished = data && (data.reserved_kobo > 0 || data.can_resubmit_business ||
    ["initializing", "pending"].includes(data.status) || (data.status === "review" && !data.identity_expired));
  const needsBank = data?.bank_linked === false ||
    (data?.bank_requirement === "corporate" && !data.business_bank_matches);
  const button = "min-h-12 rounded-xl border border-brand-border px-4 py-3 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-50";
  const primary = `${button} w-full border-0 bg-brand-evergreen text-white sm:w-fit`;
  const field = "mt-1 block min-h-12 w-full rounded-xl border border-brand-border px-3 text-base";

  return (
    <section id="merchant-verification" className="space-y-4 break-words rounded-2xl border border-brand-border bg-white p-4 text-sm leading-relaxed sm:p-6">
      {status.isLoading && <p role="status">Loading verification status...</p>}
      {status.isError && <p role="alert">
        Could not load verification availability or fees.
        <button type="button" className={button} onClick={() => { void status.refetch(); }}>Retry</button>
      </p>}
      {data && <>
        <div className="space-y-2 rounded-xl bg-brand-evergreen p-5 text-white">
          <p className="text-xs font-medium uppercase tracking-widest">Account level</p>
          <h3 className="text-2xl font-semibold">{data.tier === "identity" ? "Identity Verified" : data.tier === "business" ? "Business Verified" : "Basic"}</h3>
          <p>Online collections: {data.order_limit_naira != null && data.held_limit_naira != null
            ? `${naira(data.order_limit_naira * 100)} per order · ${naira(data.held_limit_naira * 100)} held at once`
            : "Subject to provider and risk limits"}</p>
        </div>
        <div className="space-y-2">
          {mismatch && <p role="alert" className="text-amber-800">
            Your business profile must match the CAC name. <a className="font-semibold underline" href="#business-profile">Correct your business name</a> or enter the correct registration number.
          </p>}
          <MerchantBadge tier={data.tier} />
          {data.tier === "identity" && <p>Adding CAC returns your limits to Basic and pauses company payouts until business approval. You can reuse a current identity check.</p>}
        </div>
        <p role="status" className="text-sm">
          {refresh.isPending ? "Checking identity status..." : verificationSummary(data)}
        </p>
        {refresh.isError && <p role="alert">Showing the last saved status. Refresh again before taking any action.</p>}
        {data.provider_review && <p>Your submission is complete. The identity provider returned it for review, not approval or rejection. Do not start another check.</p>}
        {data.last_provider_update && <p>Last provider update: {new Date(data.last_provider_update).toLocaleString("en-NG")} (local time)</p>}
        {data.business_payout_pending && <div className="space-y-2 rounded-xl bg-amber-50 p-4 text-amber-950">
          <h3 className="font-semibold">Company payouts paused until business approval</h3>
          {data.business_bank_matches ? <p>Business account name matches CAC. Ownership still needs review.</p>
            : data.bank_requirement === "business_or_sole_proprietor"
              ? <p>Use a business account. Personal accounts require proof that you are the sole proprietor.</p>
              : <p>Link a corporate account in the registered company name. You can complete owner identity first.</p>}
          {!data.business_bank_matches && <a href="#bank" className="font-semibold underline">Manage payout account</a>}
          {data.can_resubmit_business && data.reference && !needsBank && <>
            <p>By submitting, you authorize SuoOps to review your existing identity, registration and payout account. No new identity fee.</p>
            <button type="button" disabled={busy} className={primary}
              onClick={() => data.reference && review.mutate(data.reference)}>Submit for business review</button>
          </>}
        </div>}
        {data.payout_frozen_until && Date.parse(data.payout_frozen_until) > Date.now() &&
          <p>Separate bank-change hold until {new Date(data.payout_frozen_until).toLocaleString("en-NG")} (local time).</p>}
        {data.status !== "not_started" && data.message && <p className="text-brand-textMuted">{customerCopy(data.message)}</p>}
        {(data.reserved_kobo > 0 || data.charged_kobo > 0) && <p className="text-sm">
          Fee reserved: {naira(data.reserved_kobo)}. Fee charged for this identity attempt: {naira(data.charged_kobo)}.
        </p>}
        {data.business_verified && !mismatch
          ? <div className="space-y-2 text-sm">
            <p>CAC registration confirmed: {data.registered_name}.</p>
            {data.cac_registry_status === "active" && <p>FastCAC confirms the registration is active.</p>}
            {data.registered_rc && data.cac_registry_status && data.cac_registry_status !== "active" && <>
              <p>{data.cac_registry_status === "inactive"
                ? "FastCAC reports that this registration is inactive. Resolve it with CAC before requesting approval."
                : "Business approval needs an active FastCAC result from the last 30 days."}</p>
              <p>By rechecking, you authorize a wallet fee of {naira(data.cac_fee_kobo)} for a new exact registry match. Reusing a recent result is free.</p>
              {!data.cac_available && <p role="status">Registration checks are temporarily unavailable.</p>}
              <button type="button" className={primary} disabled={busy || !data.cac_available}
                onClick={() => cac.mutate(true)}>Recheck CAC status</button>
            </>}
          </div>
          : !unfinished && <div className="grid gap-3 border-t pt-4">
            <h3 className="text-lg font-semibold">Business registration</h3>
            <p>{data.profile_business || "Add your business name first."} <a href="#business-profile" className="font-medium underline">Edit business name</a></p>
            {data.tier === "basic" && <p>Individuals can skip registration. Registered businesses need CAC and payout account approval.</p>}
            <label className="text-sm">CAC registration number
              <input aria-label="CAC registration number" value={rc} maxLength={20}
                onChange={(event) => setRc(event.target.value)} placeholder="RC1234567 or BN1234567"
                className={field} />
            </label>
            <p>By selecting Verify business, you confirm you represent this business and authorize the wallet fee only for an exact match, including legal suffixes. This does not verify ownership or VAT status.</p>
            {!data.cac_available && <p role="status">Registration checks are temporarily unavailable.</p>}
            <button type="button" className={primary} disabled={!rc.trim() || !data.profile_business?.trim() || !data.cac_available || busy}
              onClick={() => cac.mutate(false)}>Verify business - {naira(data.cac_fee_kobo)}</button>
          </div>}
        {data.tier === "basic" && !unfinished && data.available && <>
          <h3 className="border-t pt-4 text-lg font-semibold">Verify your identity</h3>
          <p>Enter your first name and surname as shown on your ID. Your <a className="underline" href="#profile">profile</a> shows: {data.profile_name || "Name not set"}.</p>
          <p>For a personal payout account, one additional middle name between your first name and surname is OK. Leave it out of both fields. Companies need a matching company account.</p>
          {!data.business_verified && <p>Use a <a className="underline" href="#bank">bank account</a> in your own name for personal verification.</p>}
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-sm">Legal first name
              <input aria-label="Legal first name" value={first} maxLength={100} autoComplete="given-name"
                onChange={(event) => setFirst(event.target.value)} className={field} />
            </label>
            <label className="text-sm">Legal last name
              <input aria-label="Legal last name" value={last} maxLength={100} autoComplete="family-name"
                onChange={(event) => setLast(event.target.value)} className={field} />
            </label>
          </div>
          <p>
            Starting authorizes a {naira(data.identity_fee_kobo)} wallet reservation for your BVN, face and liveness check.
            Enter your BVN only on the identity provider&apos;s page. The fee is charged once you submit your ID, including no-match results.
            Cancel an unused link to release the reservation.
          </p>
          <button type="button" className={primary}
            disabled={mismatch || !data.profile_name || !first.trim() || !last.trim() || busy}
            onClick={() => identity.mutate()}>Start identity check - {naira(data.identity_fee_kobo)}</button>
        </>}
        {!data.available && <p className="text-sm text-amber-700">
          Identity checks are temporarily unavailable. No identity fee will be reserved or charged.
        </p>}
        {data.verification_url && !refresh.isError && !refresh.isPending && <a className={`${primary} block text-center`}
          href={data.verification_url} target="_blank" rel="noopener noreferrer">Continue identity check</a>}
        {data.status !== "not_started" && <div className="flex flex-wrap gap-2">
          <button type="button" className={button} disabled={busy} onClick={() => refresh.mutate()}>Refresh verification status</button>
          {!data.charged_kobo && !refresh.isError && ["pending", "initializing"].includes(data.status) && <button type="button" className={button}
            disabled={busy} onClick={() => cancel.mutate()}>Cancel unfinished identity link</button>}
        </div>}
        {data.status === "review" && !data.business_verified && <p className="text-xs">SuoOps must review your identity and personal payout account.</p>}
        {data.status === "review" && data.business_verified && <p className="text-xs">
          SuoOps must confirm your authority to represent the registered business and the ownership of
          its payout account before approval. A registry match alone is not approval.
        </p>}
        <details className="border-t"><summary className="cursor-pointer py-3 font-medium">How verification works</summary>
          Enter your NIN only on the secure verification page. Eligible stores can appear in search without a badge. Personal identity and payout approval earns Verified Seller. Verified Business also requires registration, authority and beneficial ownership checks. Higher limits and faster settlement depend on your track record, risk checks and provider requirements. Tax ID is optional in <a href="/dashboard/tax/profile" className="underline">Tax profile</a>.
        </details>
      </>}
    </section>
  );
}
