"use client";

import { useEffect, useState } from "react";
import { InvoiceCapacity } from "./collection-capacity";
import { InvoiceFeeSchedule } from "@/components/invoice-fee-schedule";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { Check, Copy, CreditCard, Download, ExternalLink, ImageIcon, QrCode, Store } from "lucide-react";
import { ShareCard } from "@/features/inventory/share-card";

import {
  disableStorefront,
  disableOnlinePayments,
  enableOnlinePayments,
  enableStorefront,
  getStorefront,
  getStorefrontQr,
  saveStorefrontLocation,
  updateStorefront,
} from "@/api/payments-storefront";
import { getBankDetails } from "@/api/bank-details";
import { Button } from "@/components/ui/button";
import { useBusinessWorkflow } from "@/features/dashboard/business-workflows";
import { useNextStep } from "@/features/next-steps/next-step-provider";
import { CurrentLocationCapture, type CapturedLocation } from "@/features/storefront/current-location-capture";
import { copyText, downloadDataUrl } from "@/lib/download";
import { trackStorefrontEnabled } from "@/lib/gtag-events";
import { StorefrontSetupGuide } from "./storefront-setup-guide";
import { StorefrontAdviser } from "./storefront-adviser";
import { BrandPreview, StoreManagement } from "./merchant-hub";
import { ShareStore } from "@/features/storefront/share-store";
import { StoreLinksEditor } from "./store-links-editor";
import { BookingPolicyEditor } from "./booking-policy-editor";

// The generated OpenAPI types don't yet include online_payments_enabled on the
// bank-details response; extend locally until types are regenerated.
type BankDetails = Awaited<ReturnType<typeof getBankDetails>> & {
  online_payments_enabled?: boolean;
};

function errorMessage(error: unknown, fallback: string): string {
  const detail = (error as { response?: { data?: { detail?: string } } })?.response
    ?.data?.detail;
  return typeof detail === "string" ? detail : fallback;
}

// 0 = Monday (matches the backend's weekday index).
const DAY_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

// Storefronts may only open between 7am and 6pm — times are clamped to this range.
const HOURS_MIN = "07:00";
const HOURS_MAX = "18:00";
const clampTime = (v: string): string =>
  !v ? v : v < HOURS_MIN ? HOURS_MIN : v > HOURS_MAX ? HOURS_MAX : v;

export function PaymentsStorefrontSection({ mode = "storefront" }: { mode?: "payments" | "storefront" }) {
  const { activeStep, complete } = useBusinessWorkflow();
  const { completed } = useNextStep();
  const isStore = mode === "storefront";
  const queryClient = useQueryClient();
  const [copied, setCopied] = useState(false);
  const [accepted, setAccepted] = useState(false);
  const [showQr, setShowQr] = useState(false);
  const [showCard, setShowCard] = useState(false);
  const [showAdvice, setShowAdvice] = useState(false);
  const [panel, setPanel] = useState("");

  const storefront = useQuery({
    queryKey: ["storefrontStatus"],
    queryFn: getStorefront,
    enabled: isStore,
    retry: false,
    refetchOnMount: "always",
  });

  // Online-payments state + bank presence both come from the bank-details
  // response, so the settings page doesn't fire a separate (slow) status call.
  const bankDetails = useQuery({
    queryKey: ["bankDetails"],
    queryFn: getBankDetails,
    retry: false,
    staleTime: 60000,
    refetchOnMount: "always",
  });

  function refreshPayments() {
    setAccepted(false);
    for (const key of ["bankDetails", "invoice-quota", "storefrontStatus", "merchantVerification", "onlinePaymentsStatus"]) {
      void queryClient.invalidateQueries({ queryKey: [key] });
    }
  }

  const enablePayments = useMutation({
    mutationFn: enableOnlinePayments,
    onSuccess: () => {
      toast.success("Online payments enabled for invoices and storefront orders.");
      // The merchant settlement account is created server-side, so flip the
      // card immediately, then reconcile.
      queryClient.setQueryData<BankDetails | undefined>(
        ["bankDetails"],
        (old) => (old ? { ...old, online_payments_enabled: true } : old),
      );
      refreshPayments();
      complete("enable-payments");
    },
    onError: (error) => toast.error(errorMessage(error, "Could not enable online payments.")),
  });

  const disablePayments = useMutation({
    mutationFn: disableOnlinePayments,
    onSuccess: () => {
      toast.success("Online payments turned off.");
      queryClient.setQueryData<BankDetails | undefined>(
        ["bankDetails"],
        (old) => (old ? { ...old, online_payments_enabled: false } : old),
      );
      refreshPayments();
    },
    onError: (error) => toast.error(errorMessage(error, "Could not turn off online payments.")),
  });

  const enableShop = useMutation({
    mutationFn: () => enableStorefront(),
    onSuccess: (data) => {
      trackStorefrontEnabled();
      if ((data?.product_count ?? 0) === 0) {
        toast(
          "Storefront enabled — but it's empty. Add products so customers can order.",
          { icon: "🛍️", duration: 6000 },
        );
      } else {
        toast.success("Storefront enabled.");
      }
      queryClient.invalidateQueries({ queryKey: ["storefrontStatus"] });
      completed("store_published");
    },
    onError: (error) => toast.error(errorMessage(error, "Could not enable your storefront.")),
  });

  const disableShop = useMutation({
    mutationFn: disableStorefront,
    onSuccess: () => {
      toast.success("Storefront hidden.");
      queryClient.invalidateQueries({ queryKey: ["storefrontStatus"] });
    },
    onError: (error) => toast.error(errorMessage(error, "Could not hide your storefront.")),
  });

  const toggleSocialPromotion = useMutation({
    mutationFn: (opt_in: boolean) => updateStorefront({ social_promotion_opt_in: opt_in }),
    onSuccess: (data) => {
      toast.success(
        data.social_promotion_opt_in
          ? "Your products may now be featured on SuoOps's Facebook & Instagram."
          : "Turned off — your products won't be featured on SuoOps's social media.",
      );
      queryClient.invalidateQueries({ queryKey: ["storefrontStatus"] });
    },
    onError: (error) => toast.error(errorMessage(error, "Could not update this setting.")),
  });

  const [desc, setDesc] = useState("");
  useEffect(() => {
    if (storefront.data?.description != null) setDesc(storefront.data.description);
  }, [storefront.data?.description]);

  // Editable store-link slug. Renaming the business does NOT auto-change it (that
  // would break links already shared), so the seller edits it here deliberately.
  const [slug, setSlug] = useState("");
  useEffect(() => {
    if (storefront.data?.slug != null) setSlug(storefront.data.slug);
  }, [storefront.data?.slug]);

  // Store details (announcement + GPS-derived city/state). Address/city/state are
  // NOT hand-typed — they come from the GPS pin (anti-fraud, exact location).
  const [details, setDetails] = useState({
    city: "",
    state: "",
    announcement: "",
  });
  // Weekly opening hours: {"0".. "6": {open, close}} (0=Mon). Absent day = closed.
  const [hours, setHours] = useState<Record<string, { open: string; close: string }>>({});
  const saved = storefront.data;
  useEffect(() => {
    setDetails(previous => ({ ...previous, city: saved?.city ?? "", state: saved?.state ?? "" }));
  }, [saved?.city, saved?.state]);
  useEffect(() => {
    setDetails(previous => ({ ...previous, announcement: saved?.announcement ?? "" }));
  }, [saved?.announcement]);
  useEffect(() => { setHours(saved?.hours ?? {}); }, [saved?.hours]);
  const [capacity, setCapacity] = useState(1);
  useEffect(() => { setCapacity(saved?.booking_capacity ?? 1); }, [saved?.booking_capacity]);

  const toggleDay = (i: number) =>
    setHours((h) => {
      const key = String(i);
      const next = { ...h };
      if (next[key]) delete next[key];
      else next[key] = { open: "09:00", close: "18:00" };
      return next;
    });
  const setDayTime = (i: number, field: "open" | "close", value: string) =>
    setHours((h) => ({ ...h, [String(i)]: { ...h[String(i)], [field]: clampTime(value) } }));

  // One Save for the whole storefront tab: description + announcement + hours.
  // (Location is saved the moment you pin it via GPS.)
  const saveStore = useMutation({
    mutationFn: () =>
      updateStorefront({
        slug:
          slug.trim() && slug.trim() !== (storefront.data?.slug ?? "")
            ? slug.trim()
            : undefined,
        description: desc.trim(),
        announcement: details.announcement.trim(),
        hours,
        booking_capacity: capacity,
      }),
    onSuccess: () => {
      toast.success("Storefront saved.");
      queryClient.invalidateQueries({ queryKey: ["storefrontStatus"] });
    },
    onError: (error) => toast.error(errorMessage(error, "Could not save your storefront.")),
  });

  // GPS location capture — server derives the state for the buyer-protection window.
  const [locBusy, setLocBusy] = useState(false);
  const handleLocate = async (loc: CapturedLocation) => {
    setLocBusy(true);
    try {
      const res = await saveStorefrontLocation(loc.lat, loc.lng, loc.accuracy);
      setDetails((d) => ({
        ...d,
        city: res.city ?? d.city,
        state: res.state ?? d.state,
      }));
      queryClient.invalidateQueries({ queryKey: ["storefrontStatus"] });
      toast.success(res.state ? `Store location saved — ${res.state}` : "Store location saved.");
    } catch (error) {
      toast.error(errorMessage(error, "Couldn't save your location. Please try again."));
    } finally {
      setLocBusy(false);
    }
  };

  const bank = bankDetails.data as BankDetails | undefined;
  const payEnabled = bank?.online_payments_enabled ?? false;
  const hasBank = Boolean(
    bank?.bank_name && bank?.account_number && bank?.account_name,
  );
  const storeEnabled = storefront.data?.enabled ?? false;
  const link = storefront.data?.link ?? null;
  const hasLogo = storefront.data?.has_logo ?? false;
  const hasListableProduct = (storefront.data?.listable_product_count ?? 0) > 0;
  const linkActive = storeEnabled && Boolean(link) && saved?.link_active === true;
  const canShare = linkActive && hasListableProduct;
  const liveInSearch = canShare && saved?.live_in_search === true;
  const visibilityLabel = !storeEnabled ? "Off"
    : !link || saved?.link_active === false ? "Link unavailable"
    : !linkActive || saved?.listable_product_count == null ? "Status unavailable"
    : !hasListableProduct ? "No listed items"
    : liveInSearch ? "Live in search" : saved.live_in_search === false ? "Link only" : "Search status unavailable";

  // Everything on the storefront tab is required before it can be saved.
  const stateSet = Boolean(details.state.trim());
  const hoursSet = Object.keys(hours).length > 0;
  const descSet = desc.trim().length > 0;
  const detailsComplete = descSet && stateSet && hoursSet;
  const savedDetailsComplete = Boolean(
    storefront.data?.description?.trim() &&
    storefront.data?.state?.trim() &&
    Object.keys(storefront.data?.hours ?? {}).length > 0,
  );

  const storefrontQr = useQuery({
    queryKey: ["storefrontQr", link],
    queryFn: getStorefrontQr,
    enabled: showQr && canShare,
    retry: false,
    staleTime: 5 * 60 * 1000,
  });

  const copyLink = async () => {
    if (!link) return;
    if (await copyText(link)) {
      setCopied(true);
      complete("copy-shop");
      completed("store_link_copied");
      setTimeout(() => setCopied(false), 2000);
    } else {
      toast.error("Could not copy the link. Select and copy the store link instead.");
    }
  };

  useEffect(() => {
    if (!isStore) return;
    const sync = () => setPanel(window.location.hash.slice(1));
    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, [isStore]);

  const editing = panel === "storefront-details" || panel === "delivery";
  const visibility = panel === "visibility";
  const linksPanel = panel === "store-links";
  const focused = editing || visibility || linksPanel;
  useEffect(() => {
    if (isStore && storefront.isSuccess && bankDetails.isSuccess) {
      document.getElementById("storefront")?.focus({ preventScroll: true });
      if (focused) document.getElementById("storefront")?.scrollIntoView?.({ block: "start" });
    }
  }, [panel, focused, isStore, storefront.isSuccess, bankDetails.isSuccess]);

  if ((isStore && storefront.isLoading) || bankDetails.isLoading) return (
    <div role="status" className="rounded-xl bg-white p-6 text-brand-textMuted">Loading settings…</div>
  );
  if ((isStore && storefront.isError) || bankDetails.isError) return (
    <div className="rounded-xl bg-white p-6">
      <p role="alert" className="text-sm text-red-800">Could not load {isStore ? "storefront" : "payment"} settings. Their status is not confirmed.</p>
      <button type="button" disabled={(isStore && storefront.isFetching) || bankDetails.isFetching}
        onClick={() => { if (isStore) void storefront.refetch(); void bankDetails.refetch(); }}
        className="mt-3 min-h-11 text-sm font-semibold text-brand-teal underline">Retry</button>
    </div>
  );

  if (!isStore) return (
      <div
        id="online-payments"
        className="divide-y divide-brand-border rounded-xl border border-brand-border bg-white px-5 text-sm [&>*]:py-4"
      >
        {activeStep === "enable-payments" && payEnabled && (
          <Button type="button" onClick={() => complete("enable-payments")}>Continue with online payments enabled</Button>
        )}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2">
            <CreditCard aria-hidden className="h-5 w-5 shrink-0 text-brand-jadeText" />
            <h3 className="font-semibold">Invoice links & storefront checkout</h3>
          </div>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${
              payEnabled
                ? "bg-emerald-100 text-emerald-700"
                : "bg-slate-100 text-slate-500"
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${payEnabled ? "bg-emerald-500" : "bg-slate-400"}`}
            />
            {payEnabled ? "Enabled" : "Off"}
          </span>
        </div>
        {payEnabled ? (
          <div className="flex items-center justify-between gap-3">
            <p>Customers can pay online.</p>
            <button
              type="button"
              onClick={() => disablePayments.mutate()}
              disabled={disablePayments.isPending}
              className="min-h-11 shrink-0 font-semibold text-rose-700 underline disabled:opacity-60"
            >
              {disablePayments.isPending ? "Turning off…" : "Turn off"}
            </button>
          </div>
        ) : (
          <div className="space-y-3 leading-relaxed">
            <p>Accept online payments on invoices and at storefront checkout.</p>
            <p>Optional for your storefront. With checkout off, buyers can request manual invoices. Review pending requests before enabling checkout; you can only dismiss them while it’s on.</p>
            <p><strong>Online invoice fee: 1% when paid at the starting rate.</strong> Drops with monthly paid volume to ₦50 flat.</p>
            <InvoiceCapacity amount={0} />
            <details className="rounded-lg border border-brand-border px-3">
              <summary className="min-h-11 cursor-pointer py-3 font-semibold">Review limits, fees & payout terms</summary>
              <InvoiceFeeSchedule />
              <dl className="space-y-3 pb-3 text-brand-textMuted">
                <div>
                  <dt className="font-semibold text-brand-text">Collection limits</dt>
                  <dd>Basic: ₦200,000 per order · ₦500,000 outstanding.</dd>
                  <dd>Identity verified: ₦400,000 per order · ₦1 million outstanding.</dd>
                  <dd>These are not daily limits. Business limits depend on review.</dd>
                </div>
                <div>
                  <dt className="font-semibold text-brand-text">Manual vs. online invoices</dt>
                  <dd>Manual invoices and Quick Sale use wallet fees and have no online collection limits. Manual invoices can show your bank details; online invoices hide them.</dd>
                </div>
                <div>
                  <dt className="font-semibold text-brand-text">Existing payment links</dt>
                  <dd>If you previously enabled payments, accepting restores eligible unpaid links. Started payments, refunds and payouts still follow the usual checks.</dd>
                </div>
                <div>
                  <dt className="font-semibold text-brand-text">Payout eligibility</dt>
                  <dd>Individuals can apply without CAC using a bank account in their own name. Verification, provider approval and buyer protection checks may delay payouts.</dd>
                </div>
              </dl>
            </details>
            {!hasBank && (
              <a href="#bank" className="inline-flex min-h-11 items-center font-semibold text-brand-jadeText underline">Add your bank account first</a>
            )}
            <label className="flex min-h-11 cursor-pointer items-start gap-3 rounded-lg bg-slate-50 p-3 font-medium">
              <input type="checkbox" checked={accepted} disabled={enablePayments.isPending || !hasBank}
                onChange={(event) => setAccepted(event.target.checked)} className="mt-1 h-5 w-5 shrink-0 accent-emerald-700" />
              I accept the online collection limits, fees and payout conditions for my business.
            </label>
            <button
              type="button"
              onClick={() => enablePayments.mutate("online-collections-v1")}
              disabled={!accepted || !hasBank || enablePayments.isPending || bankDetails.isLoading}
              className="min-h-11 rounded-lg bg-brand-evergreen px-4 py-2 font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
            >
              {enablePayments.isPending ? "Enabling…" : "Enable online payments"}
            </button>
          </div>
        )}
        <div>
          {hasBank && <a href="#bank" className="flex min-h-11 items-center font-semibold text-brand-jadeText underline">Manage bank account</a>}
          <a href="#verification" className="inline-flex min-h-11 items-center font-semibold text-brand-jadeText underline">Business & identity verification</a>
        </div>
        <details>
          <summary className="cursor-pointer font-semibold">Storefront & international fees</summary>
          <p className="mt-3 text-brand-textMuted">At online storefront checkout buyers pay a separate 3% service fee, subject to minimums and caps. Processing fees may apply. Domestic manual invoices have no second SuoOps checkout fee.</p>
          <p className="mt-2 text-brand-textMuted">International cards incur processor and platform fees. We credit wallet or storefront fees already covered against those charges. Use the NGN calculator when creating an invoice to estimate what you’ll keep.</p>
          <p className="mt-2 text-brand-textMuted">Invoices are priced in naira. Payouts follow settlement and buyer protection checks.</p>
        </details>
      </div>
  );

  return (
    <div className="space-y-6">
      <div
        id="storefront"
        tabIndex={-1}
        className="scroll-mt-24 rounded-2xl bg-white p-4 text-brand-text outline-none [&_input]:min-w-0 [&_input]:text-base [&_textarea]:text-base"
      >
        {focused && <a href="#storefront" className="inline-flex min-h-11 items-center font-medium text-brand-jadeText">← Back to storefront</a>}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2">
            <Store className="h-4 w-4 text-brand-jade" />
            <h3 className="text-base font-semibold text-brand-text">{visibility ? "Store visibility" : linksPanel ? "Social & contact links" : panel === "delivery" ? "Delivery & pickup" : editing ? "Store information" : "Public storefront"}</h3>
          </div>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${
              liveInSearch
                ? "bg-emerald-100 text-emerald-700"
                : "bg-slate-100 text-slate-500"
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${liveInSearch ? "bg-emerald-500" : "bg-slate-400"}`}
            />
            {visibilityLabel}
          </span>
        </div>
        {!focused && <div className="mt-3">
          {activeStep === "publish-shop" && canShare && savedDetailsComplete && (
            <Button type="button" onClick={() => complete("publish-shop")}>Continue to sharing</Button>
          )}
          <BrandPreview manual={!(saved?.online_payments ?? payEnabled)} fallback={bank?.business_name}
            label={saved?.listable_product_count == null ? "Item count unavailable" : `${saved.listable_product_count} listed ${saved.listable_product_count === 1 ? "item" : "items"}`} />
          {linkActive && saved?.listable_product_count === 0 && <div className="mt-3 text-sm text-brand-textMuted">
            Your store is not in search. List an active product or service with a price, photo and description to start taking orders.
            <a href="/dashboard/inventory" className="flex min-h-11 items-center font-semibold text-brand-jadeText underline">Manage inventory</a>
          </div>}
          {canShare && link && <ShareStore url={link} title={bank?.business_name || "Visit my store"} />}
          {canShare && <p className="text-sm text-brand-textMuted">
            {saved?.live_in_search === false && "Not in search. Share your link or QR code directly. "}
            {(saved?.online_payments ?? payEnabled) ? "Online checkout enabled." : "Buyers can request an invoice with a photo and delivery address. Review requests in Customer orders. Fees apply when you issue the invoice."}
          </p>}
        </div>}
        {panel === "delivery" && <p className="mt-3 text-sm text-brand-textMuted">Your pinned store location is used for courier quotes. Buyers see available delivery prices before paying. Manage dispatch and pickup in <a className="underline" href="/dashboard/storefront/orders">Customer orders</a>.</p>}
        {!focused && (!storeEnabled || !hasLogo || !savedDetailsComplete || !hasListableProduct || !hasBank || !payEnabled) && <details className="mt-3 rounded-lg border border-brand-border p-3">
          <summary className="cursor-pointer text-sm font-semibold text-brand-text">Storefront setup checklist</summary>
          <StorefrontSetupGuide
          storeEnabled={storeEnabled}
          hasLogo={hasLogo}
          detailsComplete={savedDetailsComplete}
          hasListableProduct={hasListableProduct}
          hasBankDetails={hasBank}
          paymentsEnabled={payEnabled}
          storeLink={canShare ? link : null}
          enablingStore={enableShop.isPending}
          enablingPayments={enablePayments.isPending}
          onEnableStore={() => enableShop.mutate()}
          onEnablePayments={() => window.location.assign("/dashboard/settings#online-payments")}
        />
        </details>}

        {!focused && storeEnabled && <details onToggle={(event) => setShowAdvice(event.currentTarget.open)} className="mt-3 rounded-lg border border-brand-border p-3">
          <summary className="cursor-pointer text-sm font-semibold text-brand-text">Storefront insights & improvement tips</summary>
          {showAdvice && <div className="mt-3"><StorefrontAdviser /></div>}
        </details>}

        {storeEnabled && link ? (
          <div className="mt-3 space-y-3">
            {!focused && canShare && <>
            <h4 className="text-sm font-semibold text-brand-text">Your link</h4>
            <div className="flex flex-wrap items-center gap-2 rounded-lg bg-slate-50 px-3 py-2">
              <span className="min-w-0 flex-1 basis-full truncate text-sm text-brand-text sm:basis-auto">{link}</span>
              <button
                type="button"
                onClick={copyLink}
                className="inline-flex items-center gap-1 rounded-md bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 shadow-sm ring-1 ring-slate-200 transition hover:bg-slate-100"
              >
                {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? "Copied" : "Copy"}
              </button>
              <a
                href={link}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-md bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 shadow-sm ring-1 ring-slate-200 transition hover:bg-slate-100"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                View store
              </a>
              <button
                type="button"
                onClick={() => setShowQr((v) => !v)}
                className="inline-flex items-center gap-1 rounded-md bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 shadow-sm ring-1 ring-slate-200 transition hover:bg-slate-100"
              >
                <QrCode className="h-3.5 w-3.5" />
                {showQr ? "Hide QR" : "QR code"}
              </button>
              <button
                type="button"
                onClick={() => setShowCard((v) => !v)}
                className="inline-flex items-center gap-1 rounded-md bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 shadow-sm ring-1 ring-slate-200 transition hover:bg-slate-100"
              >
                <ImageIcon className="h-3.5 w-3.5" />
                {showCard ? "Hide business card" : "Business card"}
              </button>
            </div>
            <p className="text-xs text-brand-textMuted">
              Put this link in your Instagram and TikTok bio and your WhatsApp status — buyers can order, book, track
              orders and chat with you from one page. <a href="#store-links" className="font-semibold text-brand-jadeText underline">Add your social links</a>
            </p>
            {showCard ? (
              <div className="rounded-lg border border-brand-border bg-white p-4">
                <ShareCard productName={bank?.business_name || "store"} />
              </div>
            ) : null}
            {showQr ? (
              <div className="rounded-lg border border-brand-border bg-white p-4 text-center">
                {storefrontQr.isLoading ? (
                  <div className="mx-auto h-44 w-44 animate-pulse rounded-xl bg-slate-100" />
                ) : storefrontQr.data ? (
                  <>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={storefrontQr.data.qr_png}
                      alt="Storefront QR code"
                      className="mx-auto h-44 w-44"
                    />
                    <p className="mt-2 text-xs text-brand-textMuted">
                      Scan to open your storefront. Print it, put it on your shop,
                      flyers or packaging.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        const qr = storefrontQr.data?.qr_png;
                        if (qr) downloadDataUrl(qr, "storefront-qr.png", "My storefront");
                      }}
                      className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-brand-jade px-3 py-2 text-xs font-semibold text-white transition hover:bg-brand-jadeHover"
                    >
                      <Download className="h-3.5 w-3.5" /> Download
                    </button>
                  </>
                ) : (
                  <p className="py-6 text-xs text-amber-600">
                    Could not generate the QR code. Try again in a moment.
                  </p>
                )}
              </div>
            ) : null}
            </>}
            {!focused && <StoreManagement live={linkActive} />}
            {editing && <div className="space-y-4">
            {panel !== "delivery" && <>
            <div id="storefront-details" className="scroll-mt-20">
              <label className="block text-xs font-medium text-brand-textMuted">
                Store link
              </label>
              <div className="mt-1 flex items-center rounded-lg border border-brand-border bg-white focus-within:border-brand-jade focus-within:ring-1 focus-within:ring-brand-jade">
                <span className="whitespace-nowrap pl-3 text-sm text-brand-textMuted">
                  suoops.com/store/
                </span>
                <input
                  type="text"
                  aria-label="Store link"
                  value={slug}
                  onChange={(e) =>
                    setSlug(
                      e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-").slice(0, 58),
                    )
                  }
                  placeholder="your-store"
                  className="block w-full rounded-r-lg bg-transparent px-1 py-2 text-sm text-brand-text focus:outline-none"
                />
              </div>
              <span className="mt-1 block text-[11px] text-brand-textMuted">
                Renaming your business doesn&apos;t change this. Editing it updates your
                store URL — links you already shared will stop working.
              </span>
            </div>

            <div>
              <label className="block text-xs font-medium text-brand-textMuted">
                What do you sell?{" "}
                <span className="text-rose-500">*</span>{" "}
                <span className="font-normal">(shown in the Shops directory)</span>
              </label>
              <textarea
                aria-label="What do you sell?"
                value={desc}
                onChange={(e) => setDesc(e.target.value.slice(0, 160))}
                rows={2}
                maxLength={160}
                placeholder="e.g. Fresh cakes, pastries & small chops for events."
                className="mt-1 block w-full rounded-lg border border-brand-border bg-white px-3 py-2 text-sm text-brand-text focus:border-brand-jade focus:outline-none focus:ring-1 focus:ring-brand-jade"
              />
              <span className="mt-1 block text-xs text-brand-textMuted">{desc.length}/160</span>
            </div>

            </>}
            <div className="space-y-3 rounded-lg border border-brand-border p-3">
              {panel === "delivery" || !stateSet ? (
              <div className="rounded-lg bg-brand-background/60 p-3">
                <p className="text-xs font-medium text-brand-text">
                  Store location (GPS) <span className="text-rose-500">*</span>
                </p>
                <p className="mb-2 text-[11px] text-brand-textMuted">
                  Tap to pin your shop&apos;s exact spot. This sets your store&apos;s
                  state and powers safe-payment protection for your buyers.
                </p>
                <CurrentLocationCapture
                  onCapture={handleLocate}
                  busy={locBusy}
                  confirmedLabel={details.state || null}
                  ctaLabel="Pin my store location"
                />
                {details.state ? (
                  <p className="mt-2 text-[11px] font-medium text-emerald-700">
                    ✓ Location set{details.city ? ` — ${details.city}, ` : " — "}
                    {details.state}
                  </p>
                ) : (
                  <p className="mt-2 text-[11px] text-amber-600">
                    Required — pin your location to set your state.
                  </p>
                )}
              </div>) : <a href="#delivery" className="inline-flex min-h-11 items-center text-sm underline">Delivery location · {details.state}</a>}
              {panel !== "delivery" && <>
              <div>
                <label className="block text-xs font-medium text-brand-textMuted">
                  Announcement <span className="font-normal">(optional)</span>
                </label>
                <input
                  type="text"
                  aria-label="Announcement"
                  value={details.announcement}
                  onChange={(e) => setDetails((d) => ({ ...d, announcement: e.target.value.slice(0, 200) }))}
                  placeholder="Announcement banner — e.g. 🎉 20% off this week"
                  className="mt-1 block w-full rounded-lg border border-brand-border bg-white px-3 py-2 text-sm text-brand-text focus:border-brand-jade focus:outline-none focus:ring-1 focus:ring-brand-jade"
                />
              </div>

              <div>
                <p className="mb-1.5 text-xs font-medium text-brand-textMuted">
                  Opening hours <span className="text-rose-500">*</span>{" "}
                  <span className="font-normal">(7am–6pm only — shows an “Open / Closed” badge)</span>
                </p>
                <div className="space-y-1.5">
                  {DAY_LABELS.map((label, i) => {
                    const key = String(i);
                    const day = hours[key];
                    return (
                      <div key={key} className="flex items-center gap-2">
                        <label className="flex w-16 shrink-0 items-center gap-1.5 text-xs text-brand-text">
                          <input
                            type="checkbox"
                            checked={!!day}
                            onChange={() => toggleDay(i)}
                          />
                          {label}
                        </label>
                        {day ? (
                          <div className="flex min-w-0 flex-1 items-center gap-1 text-xs text-brand-textMuted">
                            <input
                              type="time"
                              min={HOURS_MIN}
                              max={HOURS_MAX}
                              value={day.open}
                              onChange={(e) => setDayTime(i, "open", e.target.value)}
                              className="w-full min-w-0 rounded-md border border-brand-border bg-white px-2 py-1 text-xs text-brand-text focus:border-brand-jade focus:outline-none focus:ring-1 focus:ring-brand-jade"
                            />
                            <span className="shrink-0">–</span>
                            <input
                              type="time"
                              min={HOURS_MIN}
                              max={HOURS_MAX}
                              value={day.close}
                              onChange={(e) => setDayTime(i, "close", e.target.value)}
                              className="w-full min-w-0 rounded-md border border-brand-border bg-white px-2 py-1 text-xs text-brand-text focus:border-brand-jade focus:outline-none focus:ring-1 focus:ring-brand-jade"
                            />
                          </div>
                        ) : (
                          <span className="text-xs text-brand-textMuted">Closed</span>
                        )}
                      </div>
                    );
                  })}
                </div>
                <label className="mt-3 block text-xs font-medium text-brand-textMuted">
                  Bookings at the same time
                  <input
                    type="number"
                    min={1}
                    max={50}
                    value={capacity}
                    onChange={(e) => setCapacity(Math.max(1, Math.min(50, Number(e.target.value) || 1)))}
                    className="mt-1 w-24 rounded-md border border-brand-border bg-white px-2 py-1 text-xs text-brand-text"
                  />
                  <span className="mt-1 block font-normal">
                    For services: how many customers you can serve at once (chairs, staff or rooms). Booked times are hidden when full.
                  </span>
                </label>
                <BookingPolicyEditor saved={saved} />
              </div>

              </>}
              {panel !== "delivery" && !detailsComplete && (
                <p className="text-xs text-amber-600">
                  To save, add a description, pin your location, and set at least one
                  opening day.
                </p>
              )}
              <div className="flex justify-end">
                <button
                  type="button"
                  hidden={panel === "delivery"}
                  onClick={() => saveStore.mutate()}
                  disabled={saveStore.isPending || !detailsComplete}
                  className="min-h-12 w-full rounded-xl bg-brand-evergreen px-4 py-3 font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {saveStore.isPending ? "Saving…" : "Save"}
                </button>
              </div>
            </div>

            </div>}
            {linksPanel && <StoreLinksEditor saved={saved?.links} />}
            {visibility && <>
            {/* Social media auto-promotion opt-in — a curated daily batch,
                not every product, on SuoOps's own Facebook/Instagram. */}
            <div className="flex items-start justify-between gap-3 rounded-lg border border-brand-border p-3">
              <div>
                <p className="text-xs font-semibold text-brand-text">
                  Feature my products on SuoOps&apos;s social media
                </p>
                <p className="mt-1 text-[11px] text-brand-textMuted">
                  A few of your products may be picked for a free feature post on
                  SuoOps&apos;s official Facebook &amp; Instagram — extra free exposure,
                  not guaranteed for every item. You can exclude specific products
                  in Inventory, or turn this off any time.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-label="Feature my products on SuoOps social media"
                aria-checked={Boolean(storefront.data?.social_promotion_opt_in)}
                onClick={() =>
                  toggleSocialPromotion.mutate(!storefront.data?.social_promotion_opt_in)
                }
                disabled={toggleSocialPromotion.isPending}
                className={`relative h-6 w-11 shrink-0 rounded-full transition-colors disabled:opacity-60 ${
                  storefront.data?.social_promotion_opt_in ? "bg-brand-jade" : "bg-brand-border"
                }`}
              >
                <span
                  className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${
                    storefront.data?.social_promotion_opt_in ? "translate-x-5" : "translate-x-0.5"
                  }`}
                />
              </button>
            </div>

            <button
              type="button"
              onClick={() => disableShop.mutate()}
              disabled={disableShop.isPending}
              className="min-h-11 text-sm font-medium text-rose-700 underline-offset-2 hover:underline disabled:opacity-60"
            >
              {disableShop.isPending ? "Hiding…" : "Hide storefront"}
            </button>
            </>}
          </div>
        ) : (
          <div className="mt-3">
            <p className="mb-3 text-sm text-brand-textMuted">{storeEnabled ? "Your public link is unavailable. Refresh to check its status." : "Enabling makes listed products public. You can then edit store information, delivery location and hours."}</p>
            {storeEnabled ? <button type="button" className="min-h-11 underline" onClick={() => void storefront.refetch()}>Refresh storefront</button> :
            <button
              type="button"
              onClick={() => enableShop.mutate()}
              disabled={enableShop.isPending || storefront.isLoading}
              className="rounded-lg bg-brand-jade px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-jadeHover disabled:cursor-not-allowed disabled:opacity-60"
            >
              {enableShop.isPending ? "Enabling…" : "Enable storefront"}
            </button>}
            {!focused && <StoreManagement live={storeEnabled} />}
          </div>
        )}
      </div>
    </div>
  );
}
