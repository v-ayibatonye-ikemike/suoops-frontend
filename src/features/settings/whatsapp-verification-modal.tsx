/**
 * WhatsApp Phone Linking Modal
 *
 * Simple modal to add a WhatsApp phone number.
 * Phone is auto-verified on save — no OTP needed.
 */

"use client";

import React, { useState, useEffect, useRef } from "react";
import { X } from "lucide-react";
import { savePhone } from "./phone-api";
import { Button } from "@/components/ui/button";
import { useQueryClient } from "@tanstack/react-query";

/**
 * Normalize phone number to E.164 format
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

const BOT_NUMBER = "2348106865807";
const WHATSAPP_LINK = `https://wa.me/${BOT_NUMBER}?text=Hi`;

type Step = "input" | "success";

interface WhatsAppVerificationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onVerified?: (phone: string) => void;
}

export function WhatsAppVerificationModal({
  isOpen,
  onClose,
  onVerified,
}: WhatsAppVerificationModalProps) {
  const queryClient = useQueryClient();
  const [step, setStep] = useState<Step>("input");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const prevOpenRef = useRef(false);

  useEffect(() => {
    if (isOpen && !prevOpenRef.current) {
      setStep("input");
      setError(null);
      setLoading(false);
    }
    prevOpenRef.current = isOpen;
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div role="dialog" aria-modal="true" aria-label="WhatsApp verification" className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-black/50 backdrop-blur-sm"
        onClick={onClose}
      />

      <div className="relative w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute right-2 top-2 inline-flex min-h-11 min-w-11 items-center justify-center rounded-full p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
        >
          <X className="h-5 w-5" />
        </button>

        {step === "input" && (
          <div className="space-y-4">
            <div className="text-center">
              <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100">
                <svg className="h-8 w-8 text-emerald-600" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
                </svg>
              </div>
              <h3 className="text-xl font-semibold text-gray-900">
                Connect WhatsApp
              </h3>
              <p className="mt-2 text-sm text-gray-600">
                Enter your WhatsApp number to start creating invoices via chat.
              </p>
            </div>

            {error && (
              <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-600">
                {error}
              </div>
            )}

            <div className="space-y-4">
              <input
                type="tel"
                id="phone-input"
                placeholder="08012345678"
                className="w-full rounded-lg border border-gray-300 px-4 py-3 text-center text-lg focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                autoFocus
              />
              <Button
                type="button"
                disabled={loading}
                className="w-full"
                onClick={async () => {
                  const input = document.getElementById("phone-input") as HTMLInputElement;
                  const phoneInput = input?.value || "";

                  if (!phoneInput?.trim()) {
                    setError("Enter your WhatsApp number");
                    return;
                  }

                  setError(null);
                  setLoading(true);
                  const normalizedPhone = normalizePhone(phoneInput);

                  try {
                    await savePhone({ phone: normalizedPhone });
                    setStep("success");
                    queryClient.invalidateQueries({ queryKey: ["currentUser"] });
                    onVerified?.(normalizedPhone);

                    setTimeout(() => {
                      onClose();
                    }, 3000);
                  } catch (err: unknown) {
                    let message = "Failed to save phone number. Try again.";
                    if (err && typeof err === "object") {
                      const axiosError = err as {
                        response?: { data?: { detail?: string }; status?: number };
                        message?: string;
                      };
                      message = axiosError?.response?.data?.detail || axiosError?.message || message;
                    }
                    setError(message);
                  } finally {
                    setLoading(false);
                  }
                }}
              >
                {loading ? "Saving..." : "Save & Connect"}
              </Button>
            </div>
          </div>
        )}

        {step === "success" && (
          <div className="space-y-4 text-center">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100">
              <svg className="h-8 w-8 text-emerald-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <h3 className="text-xl font-semibold text-gray-900">
              WhatsApp Connected! 🎉
            </h3>
            <p className="text-sm text-gray-600">
              You can now create invoices by texting our bot.
            </p>
            <a
              href={WHATSAPP_LINK}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-6 py-3 font-semibold text-white transition hover:bg-emerald-600"
            >
              Try It Now: &quot;Invoice John 50k for design&quot;
            </a>
          </div>
        )}
      </div>
    </div>
  );
}
