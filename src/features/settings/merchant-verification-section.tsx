"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { MerchantBadge } from "@/components/merchant-badge";
import {
  cancelMerchantIdentity, getMerchantVerification, refreshMerchantIdentity,
  startMerchantIdentity, verifyMerchantCAC,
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
    mutationFn: () => {
      if (!status.data?.cac_available) throw new Error("Registration checks are unavailable.");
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
          {data.tier === "identity" && <p>Adding a CAC registration will reset your limits to Basic until a new paid identity check and business review are approved.</p>}
        </div>
        <p role="status" className="text-sm">
          {data.eligible ? "Merchant verification approved."
            : data.tier === "identity" ? "Personal identity and payout account approved."
            : data.status === "approved" ? "Your details or verification validity changed. Verification is required again."
            : data.status === "review" ? "Application under review"
            : data.status === "pending" ? "Identity check in progress"
            : data.status === "not_started" ? "Local bank transfers do not require these checks."
            : `Verification status: ${data.status.replaceAll("_", " ")}.`}
        </p>
        {data.status !== "not_started" && data.message && <p className="text-brand-textMuted">{customerCopy(data.message)}</p>}
        {(data.reserved_kobo > 0 || data.charged_kobo > 0) && <p className="text-sm">
          Fee reserved: {naira(data.reserved_kobo)}. Fee charged for this identity attempt: {naira(data.charged_kobo)}.
        </p>}
        {data.business_verified && !mismatch
          ? <p className="text-sm">CAC registration confirmed: {data.registered_name}.</p>
          : !unfinished && <div className="grid gap-3 border-t pt-4">
            <h3 className="text-lg font-semibold">Business registration</h3>
            <p>{data.profile_business || "Add your business name first."} <a href="#business-profile" className="font-medium underline">Edit business name</a></p>
            {data.tier === "basic" && <p>Registering a business? Check CAC first to avoid paying for identity twice. Individuals can skip this step.</p>}
            <label className="text-sm">CAC registration number
              <input aria-label="CAC registration number" value={rc} maxLength={20}
                onChange={(event) => setRc(event.target.value)} placeholder="RC1234567 or BN1234567"
                className={field} />
            </label>
            <p>By selecting Verify business, you confirm you represent this business and authorize the wallet fee only for an exact match, including legal suffixes. This does not verify ownership or VAT status.</p>
            {!data.cac_available && <p role="status">Registration checks are temporarily unavailable.</p>}
            <button type="button" className={primary} disabled={!rc.trim() || !data.profile_business?.trim() || !data.cac_available || busy}
              onClick={() => cac.mutate()}>Verify business - {naira(data.cac_fee_kobo)}</button>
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
            Starting authorizes a {naira(data.identity_fee_kobo)} wallet reservation for your NIN, face and liveness check.
            It is charged once you submit your ID, including no-match results.
            Cancel an unused link to release the reservation.
          </p>
          <button type="button" className={primary}
            disabled={mismatch || !data.profile_name || !first.trim() || !last.trim() || busy}
            onClick={() => identity.mutate()}>Start identity check - {naira(data.identity_fee_kobo)}</button>
        </>}
        {!data.available && <p className="text-sm text-amber-700">
          Identity checks are temporarily unavailable. No identity fee will be reserved or charged.
        </p>}
        {data.verification_url && <a className={`${primary} block text-center`}
          href={data.verification_url} target="_blank" rel="noopener noreferrer">Continue identity check</a>}
        {data.status !== "not_started" && <div className="flex flex-wrap gap-2">
          <button type="button" className={button} disabled={busy} onClick={() => refresh.mutate()}>Refresh verification status</button>
          {["pending", "initializing"].includes(data.status) && <button type="button" className={button}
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
