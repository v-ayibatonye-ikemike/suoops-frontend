/**
 * Phone Number Section
 *
 * Allows users to add their WhatsApp phone number.
 * A saved number is pending until verified via the WhatsApp bot or a code.
 */

"use client";

import { useCallback, useState, useEffect } from "react";
import { requestPhoneChangeOtp, savePhone } from "./phone-api";
import { PhoneCodeVerify } from "./phone-code-verify";
import { Button } from "@/components/ui/button";

/**
 * Normalize phone number to E.164 format
 * Handles Nigerian numbers: 0801234567 → +2348012345678
 */
function normalizePhone(input: string): string {
  const trimmed = input.replace(/\s+/g, "");

  if (trimmed.startsWith("+")) return trimmed;

  if (trimmed.startsWith("0") && trimmed.length === 11 && "789".includes(trimmed[1])) {
    return `+234${trimmed.slice(1)}`;
  }
  if (trimmed.startsWith("234") && trimmed.length === 13) {
    return `+${trimmed}`;
  }
  if (trimmed.length === 10 && "789".includes(trimmed[0])) {
    return `+234${trimmed}`;
  }

  return `+${trimmed}`;
}

type Step = "input" | "verified";

interface PhoneNumberSectionProps {
  currentPhone?: string | null;
  pendingPhone?: string | null;
  onPhoneVerified?: (phone: string) => void;
}

export function PhoneNumberSection({
  currentPhone,
  pendingPhone,
  onPhoneVerified,
}: PhoneNumberSectionProps) {
  const [step, setStep] = useState<Step>(currentPhone || pendingPhone ? "verified" : "input");
  const [phone, setPhone] = useState(currentPhone || pendingPhone || "");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  // Step-up OTP challenge (shown when CHANGING an existing number).
  const [otpChallenge, setOtpChallenge] = useState(false);
  const [otpCode, setOtpCode] = useState("");
  // A saved number the owner still has to prove (bot message or code).
  const [awaitingVerify, setAwaitingVerify] = useState<string | null>(
    pendingPhone && pendingPhone !== currentPhone ? pendingPhone : null,
  );

  useEffect(() => {
    if (currentPhone) {
      setStep("verified");
      setPhone(currentPhone);
    } else if (pendingPhone) {
      // Phone saved but not yet verified via bot
      setStep("input");
      setPhone(pendingPhone);
    }
  }, [currentPhone, pendingPhone]);

  const handleSavePhone = useCallback(
    async (event: React.FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      setError(null);
      setSuccess(null);

      const formData = new FormData(event.currentTarget);
      const phoneInput = formData.get("phone") as string;

      if (!phoneInput?.trim()) {
        setError("Enter your WhatsApp number");
        return;
      }

      setLoading(true);
      const normalizedPhone = normalizePhone(phoneInput);
      const existing = currentPhone || pendingPhone || "";
      const isChange = Boolean(existing) && normalizedPhone !== existing;

      try {
        // Changing an existing number requires a step-up code sent to the
        // current number first.
        if (isChange && !otpChallenge) {
          await requestPhoneChangeOtp();
          setPhone(normalizedPhone);
          setOtpChallenge(true);
          setSuccess("We sent a confirmation code to your current number.");
          return;
        }
        if (isChange && otpCode.trim().length < 4) {
          setError("Enter the confirmation code we sent you.");
          return;
        }
        const result = await savePhone({
          phone: normalizedPhone,
          otp: isChange ? otpCode.trim() : undefined,
        });
        setOtpChallenge(false);
        setOtpCode("");
        setSuccess(result.detail || "Phone number saved!");
        if (normalizedPhone === currentPhone) {
          setPhone(normalizedPhone);
          setStep("verified");
          onPhoneVerified?.(normalizedPhone);
        } else {
          setAwaitingVerify(normalizedPhone);
        }
      } catch (err) {
        const message =
          (err as { response?: { data?: { detail?: string } } })?.response?.data
            ?.detail || "Failed to save phone number. Try again.";
        setError(message);
      } finally {
        setLoading(false);
      }
    },
    [onPhoneVerified, currentPhone, pendingPhone, otpChallenge, otpCode],
  );

  if (awaitingVerify) {
    return (
      <div className="space-y-4">
        {success && (
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
            {success}
          </div>
        )}
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <p className="font-semibold">Verify {awaitingVerify.replace(/\d(?=(?:\D*\d){4})/g, "•")}</p>
          <p className="mt-1">
            Message the SuoOps bot from this number, or get a code on WhatsApp.
            {currentPhone ? " Your current number stays active until then." : ""}
          </p>
          <a
            href="https://wa.me/2348106865807?text=Hi"
            target="_blank"
            rel="noopener noreferrer"
            className="mt-3 inline-flex min-h-11 items-center font-semibold text-emerald-700 underline"
          >
            Open WhatsApp
          </a>
          <PhoneCodeVerify
            phone={awaitingVerify}
            onVerified={() => {
              setPhone(awaitingVerify);
              setAwaitingVerify(null);
              setStep("verified");
              setSuccess("Phone verified.");
              onPhoneVerified?.(awaitingVerify);
            }}
          />
        </div>
      </div>
    );
  }

  // ── Verified state ────────────────────────────────────────────────
  if (step === "verified") {
    const botNumber = "2348106865807";
    const whatsappLink = `https://wa.me/${botNumber}?text=Hi`;

    return (
      <div className="space-y-4">
        {success && (
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
            {success}
          </div>
        )}
        {error && (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-600">
            {error}
          </div>
        )}
        <div className="flex flex-col gap-4 rounded-xl border border-brand-border bg-brand-background p-4 text-brand-text md:flex-row md:items-center md:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-brand-textMuted">
              WhatsApp Number
            </p>
            <p className="mt-1.5 text-lg font-semibold text-brand-text">
              {phone.replace(/\d(?=(?:\D*\d){4})/g, "•")}
            </p>
            <p className="mt-1 text-xs font-semibold uppercase tracking-wide text-brand-primary">
              ✓ Connected
            </p>
          </div>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => {
                setStep("input");
                setPhone("");
                setError(null);
                setSuccess(null);
              }}
              disabled={loading}
            >
              Change Number
            </Button>
          </div>
        </div>

        <p className="text-xs text-brand-textMuted">
          Required on every account — you can change it anytime, but it can&apos;t be removed.
        </p>

        {/* WhatsApp Bot Link */}
        <a
          href={whatsappLink}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-700 transition-colors hover:bg-emerald-100"
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-500 text-white">
            <svg className="h-5 w-5" fill="currentColor" viewBox="0 0 24 24">
              <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
            </svg>
          </div>
          <div className="flex-1">
            <p className="font-semibold">Open SuoOps Bot</p>
            <p className="text-sm text-emerald-600">Create invoices via WhatsApp</p>
          </div>
          <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
          </svg>
        </a>
      </div>
    );
  }

  // ── Input step ────────────────────────────────────────────────────
  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-blue-200 bg-blue-50 p-4">
        <h3 className="font-semibold text-blue-900 mb-2">📱 How to create invoices via WhatsApp</h3>
        <ol className="text-sm text-blue-800 space-y-1 list-decimal list-inside">
          <li>Add your WhatsApp number below</li>
          <li>Save our bot number: <strong>+234 810 686 5807</strong></li>
          <li>Send a message like: <em>&ldquo;Invoice John 50k for logo design&rdquo;</em></li>
          <li>Invoice is created and sent to your customer instantly!</li>
        </ol>
      </div>

      <form onSubmit={handleSavePhone} className="space-y-4">
        {success && (
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
            {success}
          </div>
        )}
        {error && (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-600">
            {error}
          </div>
        )}
        <div className="space-y-2">
          <label
            htmlFor="phone"
            className="text-xs font-semibold uppercase tracking-wide text-brand-textMuted"
          >
            WhatsApp Number
          </label>
          <input
            id="phone"
            name="phone"
            type="tel"
            defaultValue={phone}
            placeholder="0801 234 5678"
            required
            disabled={loading}
            className="w-full rounded-lg border border-brand-border bg-white px-3 py-2.5 text-sm text-brand-text outline-none transition focus:border-brand-primary focus:ring-2 focus:ring-brand-primary/20 disabled:cursor-not-allowed disabled:bg-brand-background"
          />
          <p className="text-xs text-brand-textMuted">
            Enter the number you use on WhatsApp — you&apos;ll activate it via our bot.
          </p>
        </div>
        {otpChallenge && (
          <div className="space-y-2">
            <label
              htmlFor="phone-otp"
              className="text-xs font-semibold uppercase tracking-wide text-brand-textMuted"
            >
              Confirmation code
            </label>
            <input
              id="phone-otp"
              name="phone-otp"
              type="text"
              inputMode="numeric"
              maxLength={6}
              value={otpCode}
              onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
              placeholder="6-digit code"
              className="w-full rounded-lg border border-brand-border bg-white px-3 py-2.5 text-sm text-brand-text outline-none transition focus:border-brand-primary focus:ring-2 focus:ring-brand-primary/20"
            />
            <p className="text-xs text-brand-textMuted">
              Sent to your current number to confirm it&apos;s you — keeps your account safe.
            </p>
          </div>
        )}
        <Button type="submit" disabled={loading} className="w-full">
          {loading ? "Saving..." : otpChallenge ? "Confirm & Save" : "Save Number"}
        </Button>
      </form>
    </div>
  );
}
