"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Building2, CreditCard, ArrowRight } from "lucide-react";
import { getApiErrorMessage } from "@/api/errors";
import { getBankDetails, requestBankChangeOtp, updateBankDetails } from "@/api/bank-details";
import { NIGERIAN_BANKS } from "@/features/settings/bank-details-form.constants";
import { useTeamRole } from "@/features/settings/use-team-role";

/**
 * Require bank details at invoice creation, not when entering the workspace.
 * Bank changes still require the owner's confirmation code.
 */
export function BankDetailsRequiredGate({ children }: { children: React.ReactNode }) {
  const [bankName, setBankName] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [accountName, setAccountName] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Step-up OTP: setting a payout account requires a code sent to the owner.
  const [otpChallenge, setOtpChallenge] = useState(false);
  const [otpCode, setOtpCode] = useState("");
  const queryClient = useQueryClient();
  const role = useTeamRole();

  const { data: user, isLoading, error: userError, refetch } = useQuery({
    queryKey: ["bankDetails"],
    queryFn: getBankDetails,
    enabled: !role.loading && !role.error && role.isAdmin,
    staleTime: 60000,
    retry: false,
  });

  if (role.loading) return <p role="status">Checking invoice permissions...</p>;
  if (role.error) return (
    <div role="alert" className="rounded-lg bg-amber-50 p-4 text-sm text-amber-900">
      Could not check invoice permissions.
      <button type="button" onClick={() => void role.refresh()} className="ml-2 font-semibold underline">
        Retry invoice permissions
      </button>
    </div>
  );
  // Members invoice on behalf of the owner; the invoice API checks the owner's bank details.
  if (!role.isAdmin) return <>{children}</>;

  if (isLoading) return <p role="status">Checking your invoice payment details...</p>;

  if (userError || !user) return (
    <div role="alert" className="rounded-lg bg-amber-50 p-4 text-sm text-amber-900">
      Could not check your bank details. Invoice creation is unavailable until we can confirm them.
      <button type="button" onClick={() => void refetch()} className="ml-2 font-semibold underline">
        Retry bank details
      </button>
    </div>
  );

  if (user.bank_name?.trim() && user.account_number?.trim() && user.account_name?.trim()) {
    return <>{children}</>;
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!bankName) {
      setError("Please select your bank.");
      return;
    }
    if (!accountNumber || accountNumber.length !== 10) {
      setError("Please enter a valid 10-digit account number.");
      return;
    }
    if (!accountName.trim()) {
      setError("Please enter the account name.");
      return;
    }

    // Step-up: setting a payout account requires an OTP. First request the code,
    // then submit the details together with it.
    if (!otpChallenge) {
      setLoading(true);
      try {
        await requestBankChangeOtp();
        setOtpChallenge(true);
      } catch (err) {
        setError(getApiErrorMessage(err, "Couldn't send your confirmation code. Please try again."));
      } finally {
        setLoading(false);
      }
      return;
    }

    if (otpCode.trim().length < 4) {
      setError("Enter the confirmation code we sent you.");
      return;
    }

    setLoading(true);
    try {
      await updateBankDetails({
        bank_name: bankName,
        account_number: accountNumber,
        account_name: accountName.trim(),
        otp: otpCode.trim(),
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["currentUser"] }),
        queryClient.invalidateQueries({ queryKey: ["bankDetails"] }),
      ]);
      void queryClient.invalidateQueries({ queryKey: ["activationState"] });
    } catch (err) {
      setError(getApiErrorMessage(err, "Failed to save bank details. Please try again."));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-md">
      <form onSubmit={handleSave} className="rounded-2xl border border-brand-border bg-white p-4 sm:p-6">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-brand-jade/10">
            <CreditCard className="h-7 w-7 text-brand-jade" />
          </div>
          <h2 className="text-xl font-bold text-slate-900">Add bank details before invoicing</h2>
          <p className="mt-2 text-sm text-slate-500">
            Add your bank details so customers know where to pay you. This is shown on your invoices.
          </p>
        </div>

        {error && (
          <p role="alert" className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-600">{error}</p>
        )}

        <div className="space-y-4">
          <label className="flex flex-col gap-1.5 text-sm font-semibold text-slate-700">
            <span className="flex items-center gap-2">
              <Building2 className="h-4 w-4 text-slate-400" />
              Bank name
            </span>
            <select
              value={bankName}
              onChange={(e) => setBankName(e.target.value)}
              required
              className="rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-base font-normal text-slate-900 outline-none transition focus:border-green-600 focus:ring-2 focus:ring-green-600/20"
            >
              <option value="">Select your bank</option>
              {NIGERIAN_BANKS.map((bank) => (
                <option key={bank} value={bank}>{bank}</option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1.5 text-sm font-semibold text-slate-700">
            Account number
            <input
              type="text"
              inputMode="numeric"
              maxLength={10}
              value={accountNumber}
              onChange={(e) => setAccountNumber(e.target.value.replace(/\D/g, ""))}
              placeholder="0123456789"
              required
              className="rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-base font-normal text-slate-900 outline-none transition focus:border-green-600 focus:ring-2 focus:ring-green-600/20"
            />
          </label>

          <label className="flex flex-col gap-1.5 text-sm font-semibold text-slate-700">
            Account name
            <input
              type="text"
              value={accountName}
              onChange={(e) => setAccountName(e.target.value)}
              placeholder="John Doe / Trendy Hair Empire"
              required
              className="rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-base font-normal text-slate-900 outline-none transition focus:border-green-600 focus:ring-2 focus:ring-green-600/20"
            />
            <span className="text-xs font-normal text-slate-400">
              The name on your bank account — customers will see this
            </span>
          </label>
        </div>

        {otpChallenge && (
          <label className="mt-4 flex flex-col gap-1.5 text-sm font-semibold text-slate-700">
            Confirmation code
            <input
              type="text"
              inputMode="numeric"
              maxLength={6}
              value={otpCode}
              onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
              placeholder="6-digit code"
              className="rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-base font-normal text-slate-900 outline-none transition focus:border-green-600 focus:ring-2 focus:ring-green-600/20"
            />
            <span className="text-xs font-normal text-slate-400">
              We sent a code to confirm it&apos;s you — this keeps your payout account safe.
            </span>
          </label>
        )}

        <button
          type="submit"
          disabled={loading}
          className="mt-6 flex w-full items-center justify-center gap-2 rounded-lg bg-brand-jade px-4 py-3 text-base font-semibold text-white transition hover:bg-brand-teal disabled:cursor-not-allowed disabled:opacity-70"
        >
          {loading
            ? "Saving..."
            : otpChallenge
              ? "Confirm & Start Invoicing"
              : "Send confirmation code"}
          {!loading && <ArrowRight className="h-4 w-4" />}
        </button>

        <p className="mt-3 text-center text-xs text-slate-500">
          Bank details are required for invoice payment instructions. You can close
          this form and keep preparing your catalogue or record a sale already paid in cash.
        </p>
      </form>
    </div>
  );
}
