"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNextStep } from "@/features/next-steps/next-step-provider";

import {
  deleteBankDetails,
  getBankDetails,
  requestBankChangeOtp,
  resolveBankAccount,
  updateBankDetails,
} from "@/api/bank-details";
import { DEFAULT_FORM } from "./bank-details-form.constants";
import {
  getErrorMessage,
  toFormState,
  toPayload,
} from "./bank-details-form.utils";
import {
  canClearForm,
  hasFormChanges,
  isFormComplete,
} from "./bank-details-form.validation";
import type {
  BankDetailsUpdate,
  BankFormState,
} from "./bank-details-form.types";
import { StatusBanner } from "./bank-details-status-banner";
import { MessageDisplay } from "./bank-details-message-display";
import { BankDetailsFormFields } from "./bank-details-form-fields";
import { InvoicePreview } from "./bank-details-invoice-preview";
import { BankDetailsActions } from "./bank-details-actions";

export function BankDetailsForm({ mode = "bank" }: { mode?: "business" | "bank" }) {
  const business = mode === "business";
  const [editing, setEditing] = useState(false);
  const queryClient = useQueryClient();
  const { completed } = useNextStep();
  const [formState, setFormState] = useState<BankFormState>(DEFAULT_FORM);
  const [initialValues, setInitialValues] =
    useState<BankFormState>(DEFAULT_FORM);
  const [successMessage, setSuccessMessage] = useState("");
  const [resolveStatus, setResolveStatus] = useState<
    "idle" | "resolving" | "resolved" | "error"
  >("idle");
  const [resolveError, setResolveError] = useState("");
  // Step-up OTP challenge state (shown when changing an existing bank account).
  const [otpChallenge, setOtpChallenge] = useState(false);
  const [otpCode, setOtpCode] = useState("");
  // Only auto-resolve after the user edits the form, never on initial hydration.
  const userEditedRef = useRef(false);

  const successTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const {
    data: bankDetails,
    isLoading,
    isError,
    error,
  } = useQuery({
    queryKey: ["bankDetails"],
    queryFn: getBankDetails,
  });

  const showSuccess = useCallback((message: string) => {
    setSuccessMessage(message);
    if (successTimeoutRef.current) {
      clearTimeout(successTimeoutRef.current);
    }
    successTimeoutRef.current = setTimeout(() => setSuccessMessage(""), 4000);
  }, []);

  const updateMutation = useMutation({
    mutationFn: (payload: BankDetailsUpdate & { otp?: string }) => updateBankDetails(payload),
    onSuccess: (updated) => {
      const nextState = toFormState(updated);
      setInitialValues(nextState);
      setFormState(nextState);
      setOtpChallenge(false);
      setOtpCode("");
      queryClient.setQueryData(["bankDetails"], updated);
      // Bank details gate the "Enable online payments" button on the same
      // page; refresh its status so the button unlocks immediately.
      queryClient.invalidateQueries({ queryKey: ["onlinePaymentsStatus"] });
      setEditing(false);
      void queryClient.invalidateQueries({ queryKey: ["merchantVerification"] });
      void queryClient.invalidateQueries({ queryKey: ["currentUser"] });
      showSuccess(business ? "Business name saved." : "Bank details saved.");
      if (!business) completed("bank_details_saved");
    },
  });

  // Step-up OTP required to change an EXISTING bank account.
  const requestOtpMutation = useMutation({
    mutationFn: requestBankChangeOtp,
    onSuccess: () => {
      setOtpChallenge(true);
      showSuccess("Confirmation code sent.");
    },
  });

  const deleteMutation = useMutation({
    mutationFn: deleteBankDetails,
    onSuccess: () => {
      setInitialValues(DEFAULT_FORM);
      setFormState(DEFAULT_FORM);
      queryClient.invalidateQueries({ queryKey: ["bankDetails"] });
      queryClient.invalidateQueries({ queryKey: ["onlinePaymentsStatus"] });
      void queryClient.invalidateQueries();
      setEditing(false);
      showSuccess("Bank details and business name removed.");
    },
  });

  useEffect(() => {
    if (editing || updateMutation.isPending || deleteMutation.isPending) {
      return;
    }
    const nextState = toFormState(bankDetails);
    setInitialValues(nextState);
    setFormState((prev) => ({
      businessName:
        prev.businessName && bankDetails === undefined
          ? prev.businessName
          : nextState.businessName,
      bankName:
        prev.bankName && bankDetails === undefined
          ? prev.bankName
          : nextState.bankName,
      accountNumber:
        prev.accountNumber && bankDetails === undefined
          ? prev.accountNumber
          : nextState.accountNumber,
      accountName:
        prev.accountName && bankDetails === undefined
          ? prev.accountName
          : nextState.accountName,
    }));
  }, [bankDetails, editing, updateMutation.isPending, deleteMutation.isPending]);

  useEffect(
    () => () => {
      if (successTimeoutRef.current) clearTimeout(successTimeoutRef.current);
    },
    []
  );

  // Live account-name resolution: once a bank + 10-digit number are entered,
  // verify the holder's name via Paystack and auto-fill it so the saved name
  // always matches the bank exactly.
  useEffect(() => {
    if (!userEditedRef.current) return;
    const bank = formState.bankName.trim();
    const acct = formState.accountNumber.trim();
    if (!bank || acct.length !== 10) {
      setResolveStatus("idle");
      setResolveError("");
      return;
    }
    let cancelled = false;
    setResolveStatus("resolving");
    setResolveError("");
    const timer = setTimeout(async () => {
      try {
        const { account_name } = await resolveBankAccount(bank, acct);
        if (cancelled) return;
        setFormState((prev) => ({ ...prev, accountName: account_name }));
        setResolveStatus("resolved");
      } catch (err) {
        if (cancelled) return;
        setResolveStatus("error");
        // Inline verification is best-effort. Show the API's message if it gave a
        // specific one, else a clear instruction — never a raw "status code 400".
        const detail = getErrorMessage(err);
        setResolveError(
          detail && !/something went wrong/i.test(detail)
            ? detail
            : "Couldn't verify this account. Check the number and bank, or type the name manually.",
        );
      }
    }, 600);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [formState.bankName, formState.accountNumber]);

  const handleFieldChange = useCallback(
    (field: keyof BankFormState, value: string) => {
      userEditedRef.current = true;
      setFormState((prev) => ({ ...prev, [field]: value }));
      if (field === "accountName") {
        // User is overriding the resolved name manually.
        setResolveStatus("idle");
        setResolveError("");
      }
      if (updateMutation.isError) updateMutation.reset();
      if (deleteMutation.isError) deleteMutation.reset();
    },
    [deleteMutation, updateMutation]
  );

  const handleAccountNumberChange = useCallback(
    (value: string) => {
      const numeric = value.replace(/\D/g, "").slice(0, 10);
      handleFieldChange("accountNumber", numeric);
    },
    [handleFieldChange]
  );

  const handleSubmit = useCallback(
    (event: React.FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      const hasChanges = hasFormChanges(formState, initialValues);
      if (!hasChanges) return;
      if (updateMutation.isPending || requestOtpMutation.isPending || deleteMutation.isPending) return;
      if (business) {
        if (formState.businessName.trim()) updateMutation.mutate({ business_name: formState.businessName.trim() });
        return;
      }
      if (!isFormComplete(formState) || resolveStatus === "resolving" || (otpChallenge && otpCode.length < 4)) return;
      // Setting OR changing the payout account needs a step-up OTP first (a
      // hijacked session must not be able to point payouts at an attacker).
      const bankBeingSet =
        Boolean(formState.bankName && formState.accountNumber) &&
        (formState.bankName !== initialValues.bankName ||
          formState.accountNumber !== initialValues.accountNumber);
      if (bankBeingSet && !otpChallenge) {
        requestOtpMutation.mutate();
        return;
      }
      updateMutation.mutate({
        ...toPayload({ ...formState, businessName: "" }),
        otp: otpChallenge ? otpCode : undefined,
      });
    },
    [formState, initialValues, updateMutation, requestOtpMutation, deleteMutation.isPending, business, resolveStatus, otpChallenge, otpCode]
  );

  const handleClear = useCallback(() => {
    const canClear = canClearForm(initialValues);
    if (!canClear || deleteMutation.isPending) {
      return;
    }
    const confirmed =
      typeof window === "undefined" ||
      window.confirm(
        "Remove the bank account and saved business name? This also removes invoice payment instructions and may affect verification."
      );
    if (!confirmed) return;
    deleteMutation.mutate();
  }, [initialValues, deleteMutation]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="text-sm text-brand-textMuted">
          Loading bank details...
        </div>
      </div>
    );
  }

  const fetchError = isError ? getErrorMessage(error) : null;

  if (fetchError) {
    return (
      <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
        {fetchError}
      </div>
    );
  }

  const isConfigured = bankDetails?.is_configured ?? false;
  const hasChanges = hasFormChanges(formState, initialValues);
  const isFormValid = isFormComplete(formState) && resolveStatus !== "resolving";
  const canClear = canClearForm(initialValues);
  const isPending = updateMutation.isPending || deleteMutation.isPending;
  const updateError = updateMutation.isError
    ? getErrorMessage(updateMutation.error)
    : null;
  const deleteError = deleteMutation.isError
    ? getErrorMessage(deleteMutation.error)
    : null;

  const primary = "min-h-12 rounded-xl bg-brand-evergreen px-5 font-semibold text-white disabled:opacity-50";
  const cancelEdit = () => {
    userEditedRef.current = false;
    setResolveStatus("idle");
    setResolveError("");
    setFormState(initialValues);
    setEditing(false);
    updateMutation.reset();
    requestOtpMutation.reset();
  };
  if (business) return (
    <form onSubmit={handleSubmit} className="grid gap-4">
      <MessageDisplay successMessage={successMessage} updateError={updateError} deleteError={null} />
      {editing || !bankDetails?.business_name ? <>
        <label>Business name
          <input required autoComplete="organization" className="mt-2 block min-h-12 w-full rounded-xl border px-3 text-base"
            value={formState.businessName} onChange={e => handleFieldChange("businessName", e.target.value)} />
        </label>
        <p className="text-sm text-brand-textMuted">Use the full registered name, including its suffix. A name change may require verification again.</p>
        <button className={primary} disabled={isPending || !hasChanges || !formState.businessName.trim()}>Save business name</button>
        {editing && <button type="button" disabled={isPending} className="min-h-11" onClick={cancelEdit}>Cancel</button>}
      </> : <>
        <p className="break-words text-xl font-semibold">{bankDetails.business_name}</p>
        <p className="text-sm text-brand-textMuted">Shown on invoices and receipts.</p>
        <button type="button" className={primary} onClick={() => setEditing(true)}>Edit business name</button>
        <a className="py-3 font-medium text-brand-jadeText underline" href="#verification">Check registration status</a>
      </>}
    </form>
  );
  if (!editing && isConfigured && bankDetails) return (
    <section className="grid gap-4">
      <MessageDisplay successMessage={successMessage} updateError={updateError} deleteError={deleteError} />
      <div className="rounded-xl bg-slate-50 p-4">
        <p className="text-sm font-medium">{bankDetails.bank_name} · Linked</p>
        <p className="my-2 text-xl font-semibold tabular-nums">•••••• {bankDetails.account_number?.slice(-4)}</p>
        <p className="break-words">{bankDetails.account_name}</p>
      </div>
      <p className="text-sm text-brand-textMuted">Changing this account pauses payouts for 48 hours.</p>
      <button type="button" className={primary} disabled={isPending} onClick={() => setEditing(true)}>Change bank account</button>
      <button type="button" className="min-h-11 text-sm text-red-700" disabled={isPending} onClick={handleClear}>Remove bank account</button>
    </section>
  );
  return (
    <form onSubmit={handleSubmit} className="space-y-4 [&_input]:text-base">
      <StatusBanner
        isConfigured={isConfigured}
        hasChanges={hasChanges}
        isPending={isPending}
      />

      <MessageDisplay
        successMessage={successMessage}
        updateError={updateError || (requestOtpMutation.isError ? getErrorMessage(requestOtpMutation.error) : null)}
        deleteError={deleteError}
      />

      <BankDetailsFormFields
        formState={formState}
        onFieldChange={handleFieldChange}
        onAccountNumberChange={handleAccountNumberChange}
        resolveStatus={resolveStatus}
        resolveError={resolveError}
      />

      <details><summary className="cursor-pointer py-3">Preview invoice details</summary><InvoicePreview formState={formState} /></details>

      <BankDetailsActions
        canClear={canClear && !!initialValues.accountNumber && !editing}
        hasChanges={hasChanges}
        isFormValid={isFormValid}
        isDeleting={deleteMutation.isPending}
        isSaving={updateMutation.isPending || requestOtpMutation.isPending}
        onClear={handleClear}
      />
      {editing && <button type="button" className="min-h-11 w-full" disabled={isPending || requestOtpMutation.isPending} onClick={cancelEdit}>Cancel editing</button>}

      {otpChallenge && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-0 sm:items-center sm:p-4">
          <div className="w-full max-w-sm rounded-t-2xl bg-white p-5 sm:rounded-2xl">
            <h3 className="text-base font-bold text-brand-text">Confirm bank change</h3>
            <p className="mt-1 text-xs text-brand-textMuted">
              Enter the code we sent to your WhatsApp to confirm changing your payout
              account. For your safety, payouts pause for 48 hours after a change.
            </p>
            <input
              type="text"
              inputMode="numeric"
              aria-label="Confirmation code"
              autoComplete="one-time-code"
              value={otpCode}
              onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, "").slice(0, 8))}
              placeholder="Enter code"
              className="mt-3 block w-full rounded-lg border border-brand-border bg-white px-3 py-2.5 text-center text-lg tracking-[0.3em] text-brand-text focus:border-brand-jade focus:outline-none focus:ring-2 focus:ring-brand-jade/20"
            />
            <div className="mt-4 flex gap-2">
              <button
                type="submit"
                disabled={otpCode.length < 4 || updateMutation.isPending}
                className="flex-1 rounded-lg bg-brand-jade py-2.5 text-sm font-semibold text-white transition hover:bg-brand-jadeHover disabled:cursor-not-allowed disabled:opacity-60"
              >
                {updateMutation.isPending ? "Confirming…" : "Confirm change"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setOtpChallenge(false);
                  setOtpCode("");
                }}
                className="rounded-lg border border-brand-border px-3 py-2.5 text-sm font-medium text-brand-textMuted hover:bg-slate-50"
              >
                Cancel
              </button>
            </div>
            <button
              type="button"
              onClick={() => requestOtpMutation.mutate()}
              disabled={requestOtpMutation.isPending}
              className="mt-3 w-full text-xs font-medium text-brand-jade hover:underline disabled:opacity-60"
            >
              {requestOtpMutation.isPending ? "Sending…" : "Resend code"}
            </button>
          </div>
        </div>
      )}
    </form>
  );
}
