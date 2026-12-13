"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import {
  cancelMerchantIdentity, getMerchantVerification, refreshMerchantIdentity,
  startMerchantIdentity, verifyMerchantCAC,
} from "@/api/merchant-verification";

function message(error: unknown): string {
  const response = error as { response?: { data?: { detail?: unknown; error?: { message?: string } } } };
  const data = response?.response?.data;
  return typeof data?.detail === "string" ? data.detail
    : data?.error?.message || "Verification could not be confirmed. Refresh the status before trying again.";
}

function naira(kobo: number): string {
  return new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN" }).format(kobo / 100);
}

export function MerchantVerificationSection() {
  const cache = useQueryClient();
  const [consent, setConsent] = useState(false);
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
    mutationFn: () => {
      if (!status.data || !consent) throw new Error("Review the current fee and consent before verification.");
      return verifyMerchantCAC({
        rc_number: rc.trim(), consent: true, expected_fee_kobo: status.data.cac_fee_kobo,
      });
    },
    onSuccess: (result) => {
      toast.success(result.charged_kobo
        ? `CAC registration confirmed. ${naira(result.charged_kobo)} charged.`
        : "CAC registration already confirmed. No new charge.");
      invalidate();
    },
    onError: (error) => { toast.error(message(error)); invalidate(); },
  });
  const identity = useMutation({
    mutationFn: () => {
      if (!status.data || !consent) throw new Error("Review the current fee and consent before verification.");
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
    onSuccess: invalidate,
    onError: (error) => toast.error(message(error)),
  });
  const cancel = useMutation({
    mutationFn: cancelMerchantIdentity,
    onSuccess: () => { setReference(null); invalidate(); },
    onError: (error) => toast.error(message(error)),
  });
  const busy = cac.isPending || identity.isPending || refresh.isPending || cancel.isPending;
  const data = status.data;
  const mismatch = data?.cac_mismatch || (data?.business_verified && !data.business_matches);
  const unfinished = data && ["initializing", "pending", "review"].includes(data.status);
  const button = "rounded-lg border border-brand-border px-3 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-50";

  return (
    <section id="merchant-verification" className="space-y-3 rounded-xl border border-brand-border bg-white p-4">
      <h3 className="text-sm font-semibold text-brand-text">Business and identity verification</h3>
      <p className="text-xs text-brand-textMuted">
        Required before a business can unlock foreign-card payments. Local bank-transfer payments do not
        require this extra setup. Crypto is not available yet and needs separate provider approval.
      </p>
      {status.isLoading && <p role="status">Loading verification status...</p>}
      {status.isError && <p role="alert">
        Could not load verification availability or fees.
        <button type="button" className={button} onClick={() => { void status.refetch(); }}>Retry</button>
      </p>}
      {data && <>
        <div className="rounded-lg bg-slate-50 p-3 text-sm">
          <p className="font-semibold">{data.tier === "identity" ? "Identity Verified" : data.tier === "business" ? "Business Verified" : "Basic"}</p>
          <p>Online collections: {data.order_limit_naira != null && data.held_limit_naira != null
            ? `${naira(data.order_limit_naira * 100)} per order · ${naira(data.held_limit_naira * 100)} held at once`
            : "Subject to provider and risk limits"}</p>
          <p>Registration name: {data.profile_name || "Not set"}</p>
          <p>Business profile: {data.profile_business || "Not set"}</p>
          <p className="text-xs">Your legal first and last names must match your registration name in order.
            Tax ID is optional and managed in Tax Settings.</p>
          {mismatch && <p role="alert" className="text-amber-800">
            Your business profile must match the CAC name. Correct your profile or registration before starting identity verification.
          </p>}
          {data.eligible && <p className="text-emerald-800">Verified Business badge active on your storefront.</p>}
          {!data.eligible && <p>Only approved businesses qualify for marketplace discovery, shopping recommendations and a storefront badge.</p>}
          {data.tier === "identity" && <p>Adding a CAC registration will reset your limits to Basic until a new paid identity check and business review are approved.</p>}
        </div>
        <p role="status" className="text-sm">
          {data.eligible ? "Merchant verification approved. Payment-provider rollout controls still apply."
            : data.tier === "identity" ? "Personal identity and payout account approved."
            : data.status === "approved" ? "Your details or verification validity changed. Verification is required again."
            : `Verification status: ${data.status.replaceAll("_", " ")}.`}
        </p>
        <p className="text-xs text-brand-textMuted">{data.message}</p>
        <p className="text-xs">
          Fee reserved: {naira(data.reserved_kobo)}. Fee charged for this identity attempt: {naira(data.charged_kobo)}.
        </p>
        {data.business_verified && !mismatch
          ? <p className="text-sm">CAC registration confirmed: {data.registered_name}.</p>
          : !unfinished && <div className="flex flex-wrap items-end gap-2">
            <label className="text-sm">CAC registration number
              <input aria-label="CAC registration number" value={rc} maxLength={20}
                onChange={(event) => setRc(event.target.value)} placeholder="RC1234567 or BN1234567"
                className="ml-2 rounded border p-2" />
            </label>
            <button type="button" className={button} disabled={!consent || !rc.trim() || !data.profile_business?.trim() || !data.cac_available || busy}
              onClick={() => cac.mutate()}>Verify business - {naira(data.cac_fee_kobo)}</button>
            <p className="w-full text-xs">Charged only for an exact CAC registration match. Your saved business name must match the full CAC name, including suffixes. This does not verify ownership or VAT status.</p>
          </div>}
        {data.tier === "basic" && !unfinished && data.available && <>
          {!data.business_verified && !mismatch && <p className="text-sm">
            No CAC? Verify your identity with a bank account in your own name. For business approval, complete CAC first to avoid a second identity fee.
          </p>}
          <div className="flex flex-wrap gap-3">
            <label className="text-sm">Legal first name
              <input aria-label="Legal first name" value={first} maxLength={100} autoComplete="given-name"
                onChange={(event) => setFirst(event.target.value)} className="ml-2 rounded border p-2" />
            </label>
            <label className="text-sm">Legal last name
              <input aria-label="Legal last name" value={last} maxLength={100} autoComplete="family-name"
                onChange={(event) => setLast(event.target.value)} className="ml-2 rounded border p-2" />
            </label>
          </div>
          <p className="text-xs">
            Reserve {naira(data.identity_fee_kobo)} for the NIN, face and liveness check.
            It is charged once you submit your ID, including no-match results.
            Unused cancelled links release the reservation. Enter your NIN only on the provider&apos;s secure page.
            We review payout ownership and, for registered businesses, authority and beneficial ownership.
          </p>
          <button type="button" className={button}
            disabled={!consent || mismatch || !data.profile_name || !first.trim() || !last.trim() || busy}
            onClick={() => identity.mutate()}>Start identity check - {naira(data.identity_fee_kobo)}</button>
        </>}
        {!data.available && <p className="text-sm text-amber-700">
          Identity checks are awaiting provider activation. No identity fee will be reserved or charged.
        </p>}
        {!data.eligible && <label className="flex items-start gap-2 text-xs">
          <input type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)} />
          I act for myself or am authorised to represent this business. I consent to the displayed fee for the check I select:
          FastCAC registration or Ninja identity and liveness verification.
        </label>}
        {data.verification_url && <a className="inline-block text-sm font-medium underline"
          href={data.verification_url} target="_blank" rel="noopener noreferrer">Continue identity check on Ninja</a>}
        {data.status !== "not_started" && <div className="flex gap-2">
          <button type="button" className={button} disabled={busy} onClick={() => refresh.mutate()}>Refresh verification status</button>
          {["pending", "initializing"].includes(data.status) && <button type="button" className={button}
            disabled={busy} onClick={() => cancel.mutate()}>Cancel unfinished identity link</button>}
        </div>}
        {data.status === "review" && !data.business_verified && <p className="text-xs">SuoOps must review your identity and personal payout account.</p>}
        {data.status === "review" && data.business_verified && <p className="text-xs">
          SuoOps must confirm your authority to represent the registered business and the ownership of
          its payout account before approving card access. A registry match alone is not approval.
        </p>}
      </>}
    </section>
  );
}
