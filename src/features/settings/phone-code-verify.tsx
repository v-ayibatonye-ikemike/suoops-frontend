"use client";

import { useState } from "react";
import { sendPhoneVerifyCode, verifyPhoneCode } from "./phone-api";

function errorDetail(err: unknown, fallback: string): string {
  return (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail || fallback;
}

/** Verify a pending WhatsApp number with a one-time code instead of messaging the bot. */
export function PhoneCodeVerify({ phone, onVerified }: { phone: string; onVerified: () => void }) {
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const send = async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await sendPhoneVerifyCode();
      setSent(true);
      setNotice(result.detail || "We sent a code to your WhatsApp.");
    } catch (err) {
      setError(errorDetail(err, "Could not send your code. Please try again."));
    } finally {
      setLoading(false);
    }
  };

  const verify = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (code.trim().length < 4) {
      setError("Enter the code we sent you.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      await verifyPhoneCode({ phone, otp: code.trim() });
      onVerified();
    } catch (err) {
      setError(errorDetail(err, "That code didn't work. Please try again."));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mt-4 text-left">
      {!sent ? (
        <button
          type="button"
          onClick={send}
          disabled={loading}
          className="min-h-11 w-full rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-70"
        >
          {loading ? "Sending..." : "Get a code instead"}
        </button>
      ) : (
        <form onSubmit={verify} className="space-y-2">
          {notice && <p className="text-xs text-slate-600">{notice}</p>}
          <label htmlFor="phone-verify-code" className="block text-sm font-semibold text-slate-700">
            Verification code
          </label>
          <div className="flex gap-2">
            <input
              id="phone-verify-code"
              inputMode="numeric"
              autoComplete="one-time-code"
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 8))}
              className="min-h-11 w-full rounded-lg border border-slate-200 px-3 text-base tracking-widest outline-none focus:border-brand-jade focus:ring-2 focus:ring-brand-jade/20"
            />
            <button
              type="submit"
              disabled={loading}
              className="min-h-11 shrink-0 rounded-lg bg-brand-jade px-4 text-sm font-semibold text-white transition hover:bg-brand-jade/90 disabled:opacity-70"
            >
              {loading ? "Checking..." : "Verify"}
            </button>
          </div>
          <button type="button" onClick={send} disabled={loading} className="min-h-11 text-xs text-brand-jadeText hover:underline">
            Send a new code
          </button>
        </form>
      )}
      {error && (
        <p role="alert" className="mt-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-600">
          {error}
        </p>
      )}
    </div>
  );
}
