"use client";

import { useEffect, useRef } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { skipToken, useQuery, useQueryClient } from "@tanstack/react-query";
import { getWalletTopupStatus } from "@/api/subscription";
import { Button } from "@/components/ui/button";
import { useNewInvoiceDrawer } from "@/features/dashboard/new-invoice-provider";
import { trackPurchaseConversion } from "@/lib/gtag-events";
import { ArrowRight, MessageCircle } from "lucide-react";
import Link from "next/link";

const BOT_NUMBER = "2348106865807";
const WHATSAPP_LINK = `https://wa.me/${BOT_NUMBER}?text=Hi`;

export default function BillingSuccessPage() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const newInvoice = useNewInvoiceDrawer();
  const queryClient = useQueryClient();
  const reference = searchParams.get("reference");
  const trackedReference = useRef<string | null>(null);
  const payment = useQuery({
    queryKey: ["walletTopupStatus", reference],
    queryFn: reference ? () => getWalletTopupStatus(reference) : skipToken,
    retry: 1,
    refetchInterval: (query) =>
      query.state.data?.status === "pending" && query.state.dataUpdateCount < 15
        ? 2000
        : false,
  });
  const status =
    !reference || payment.isError
      ? "error"
      : !payment.isFetchedAfterMount
        ? "verifying"
        : payment.data?.status === "success"
        ? "success"
        : payment.data?.status === "pending"
          ? "pending"
          : payment.data
            ? "error"
            : "verifying";

  useEffect(() => {
    if (status === "success" && trackedReference.current !== reference) {
      trackedReference.current = reference;
      void queryClient.invalidateQueries({ queryKey: ["currentUser"] });
      trackPurchaseConversion();
    }
  }, [status, reference, queryClient]);

  return (
    <div className="flex min-h-[65dvh] items-center justify-center px-4 py-6">
      <div className="w-full max-w-md rounded-2xl border border-brand-border bg-white p-5 text-brand-text shadow-sm sm:p-8">
        {(status === "verifying" || status === "pending") && (
          <div className="text-center" role="status" aria-live="polite">
            <div className="mx-auto mb-4 h-16 w-16 animate-spin rounded-full border-4 border-brand-border border-t-brand-primary"></div>
            <h1 className="text-2xl font-semibold">Processing Payment…</h1>
            <p className="mt-2 text-sm text-brand-textMuted">
              Please wait while we confirm your wallet credit. If you have been
              debited, do not pay again.
            </p>
            {status === "pending" && (
              <>
                <p className="mt-4 break-all text-xs text-brand-textMuted">
                  Awaiting confirmation for {reference}.
                </p>
                <Button
                  className="mt-4"
                  variant="outline"
                  disabled={payment.isFetching}
                  onClick={() => void payment.refetch()}
                >
                  Check payment again
                </Button>
                <Link href="/dashboard/support" className="mt-2 flex min-h-11 items-center justify-center text-sm font-semibold text-brand-teal underline">Get help with this payment</Link>
              </>
            )}
          </div>
        )}

        {status === "success" && (
          <div className="text-center">
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-brand-primary/10">
              <span className="text-4xl text-brand-primary">✓</span>
            </div>
            <h1 className="text-2xl font-semibold text-brand-primary">
              Purchase Successful!
            </h1>
            <p className="mt-2 text-sm text-brand-text">
              Your invoice wallet has been topped up.
            </p>

            <div className="mt-6 rounded-xl border border-brand-border bg-brand-background p-4 text-left">
              <p className="text-sm text-brand-textMuted">
                <span className="font-semibold text-brand-text">
                  Reference:
                </span>{" "}
                <code className="break-all text-xs">{reference}</code>
              </p>
            </div>

            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              <Button
                onClick={() => router.push("/dashboard/settings#subscription")}
                className="flex-1 bg-brand-primary text-white hover:bg-brand-primary/90"
              >
                View wallet
              </Button>
              <Button
                onClick={() => newInvoice.open()}
                variant="outline"
                className="flex-1"
              >
                Create Invoice
              </Button>
            </div>

            {/* WhatsApp invoice CTA */}
            <div className="mt-6 rounded-2xl border-2 border-[#25D366]/30 bg-[#25D366]/5 p-5 text-left">
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#25D366] text-white">
                  <MessageCircle className="h-5 w-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <h3 className="text-sm font-bold text-brand-text">
                    Prefer WhatsApp?
                  </h3>
                  <p className="mt-1 text-xs text-brand-textMuted">
                    Just text what you sold and we build a professional PDF invoice instantly.
                    No app to open, no forms to fill.
                  </p>
                  <div className="mt-3 space-y-1.5">
                    <p className="text-xs text-slate-600">
                      <span className="font-semibold">Try it:</span> send a message like:
                    </p>
                    <p className="rounded-lg bg-white px-3 py-2 text-xs text-slate-700 border border-slate-200 font-mono">
                      &quot;Invoice Joy 08012345678, 12000 wig&quot;
                    </p>
                  </div>
                  <a
                    href={WHATSAPP_LINK}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-3 inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-emerald-800 hover:underline"
                  >
                    <MessageCircle className="h-4 w-4" />
                    Open WhatsApp
                    <ArrowRight className="h-4 w-4" />
                  </a>
                </div>
              </div>
            </div>
          </div>
        )}

        {status === "error" && (
          <div className="text-center" role="alert">
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-red-50">
              <span className="text-4xl text-red-500">✗</span>
            </div>
            <h1 className="text-2xl font-semibold text-red-700">
              Payment Not Confirmed
            </h1>
            <p className="mt-2 text-sm text-brand-textMuted">
              We haven&apos;t confirmed a wallet credit for this payment. If you
              were debited, do not pay again. Check the same payment again or
              contact support with your reference.
            </p>
            {reference && (
              <p className="mt-4 break-all text-xs text-brand-textMuted">
                Reference: {reference}
              </p>
            )}

            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              <Button
                onClick={() => void payment.refetch()}
                disabled={!reference || payment.isFetching}
                className="flex-1 bg-brand-primary text-white hover:bg-brand-primary/90"
              >
                Check payment again
              </Button>
              <Button
                onClick={() => router.push("/dashboard/settings")}
                variant="outline"
                className="flex-1"
              >
                Go to Settings
              </Button>
            </div>
            <Link href="/dashboard/support" className="mt-2 flex min-h-11 items-center justify-center text-sm font-semibold text-brand-teal underline">Get help with this payment</Link>
          </div>
        )}
      </div>
    </div>
  );
}
