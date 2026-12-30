"use client";

import { coins, isCoin } from "@/lib/crypto-checkout";
import Image from "next/image";

import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";

import { Drawer } from "@/components/ui/drawer";
import { MIN_SALE_NAIRA, storefrontFee } from "@/constants/pricing";
import { getConfig } from "@/lib/config";
import { orderUpdatesLink } from "@/constants/whatsapp";
import { BuyerShoppingAssistant } from "./buyer-shopping-assistant";
import { CurrentLocationCapture, type CapturedLocation } from "./current-location-capture";
import type { StoreEvent } from "@/api/tickets";
import type { BookingPolicy } from "@/api/appointments";
import { StayBooking, type StayProduct } from "@/features/stays/stay-booking";
import type { PublicStayInfo } from "@/features/stays/types";
import { OptionsPicker } from "@/features/item-options/options-picker";
import { choicesError, describeChoices, emptyChoices, hasOptions, toPayload, unitPrice } from "@/features/item-options/item-options";
import { REPEAT_LABELS, type ItemChoices, type ItemOptionsFields, type RepeatInterval } from "@/features/item-options/types";

async function preparePhoto(file: File) {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 5 * 1024 * 1024) {
    throw new Error("Choose a JPEG, PNG or WebP up to 5 MB.");
  }
  const bitmap = await createImageBitmap(file);
  try {
    const scale = Math.min(1, 800 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Photo preview unavailable.");
    context.fillStyle = "white";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const encoded = canvas.toDataURL("image/jpeg", 0.8).split(",")[1];
    if (!encoded || encoded.length > 600000) throw new Error("Choose a smaller reference photo.");
    return encoded;
  } finally {
    bitmap.close();
  }
}

export type StoreProduct = {
  id: number;
  name: string;
  description: string | null;
  price: number | null;
  original_price?: number | null;
  discount_percent?: number;
  featured?: boolean;
  bundle_label?: string | null;
  unit: string | null;
  image_url: string | null;
  in_stock: boolean;
  category?: string | null;
  category_id?: number | null;
  fulfilment_type?: "physical" | "service" | "digital" | "stay" | null;
  duration_minutes?: number | null;
  pack_price?: number | null;
  /** Present when the product is an event ticket. */
  event?: StoreEvent | null;
  /** Present when the product is a stay (shortlet/hotel unit). */
  stay?: PublicStayInfo | null;
} & ItemOptionsFields;

/** Stays are booked by dates in their own drawer, never through the cart. */
const asStay = (p: StoreProduct | undefined): StayProduct | null =>
  p && p.fulfilment_type === "stay" && p.stay ? { id: p.id, name: p.name, description: p.description, stay: p.stay } : null;
const STAY_CTA = "Check availability";

/** Ticket sales close when the event starts; such products can't be restocked, so no "Notify me". */
const salesClosed = (p: StoreProduct) => p.event?.sale_state === "started" || p.event?.sale_state === "ended";
const unavailableLabel = (p: StoreProduct) => salesClosed(p) ? "Sales closed" : "Sold out";
const eventWhere = (event: StoreEvent) => event.venue ?? (event.online ? "Online event" : "");

type Props = {
  slug: string;
  storeName: string;
  products: StoreProduct[];
  onlinePaymentsEnabled: boolean;
  merchantVerified?: boolean;
  internationalCardsAvailable?: boolean;
  usdtCheckoutAvailable?: boolean;
  cryptoAssets?: string[];
  hours?: Record<string, { open: string; close: string }> | null;
  /** Seller's booking terms, shown upfront before a time-slot booking. */
  bookingPolicy?: BookingPolicy | null;
};

const MAX_CART_PRODUCTS = 20;
const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const MAX_PRODUCT_QUANTITY = 50;

/** Next open days (Lagos) as YYYY-MM-DD, for the booking date picker. */
function openDays(hours: Record<string, { open: string; close: string }>, count = 14): string[] {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos" }).format(new Date());
  const days: string[] = [];
  for (let offset = 0; days.length < count && offset < 60; offset++) {
    const day = new Date(`${today}T12:00:00+01:00`);
    day.setUTCDate(day.getUTCDate() + offset);
    const iso = day.toISOString().slice(0, 10);
    if (hours[String((day.getUTCDay() + 6) % 7)]) days.push(iso);
  }
  return days;
}

const dayLabel = (iso: string) => new Date(`${iso}T12:00:00+01:00`).toLocaleDateString("en-NG", {
  weekday: "short", day: "numeric", month: "short", timeZone: "Africa/Lagos",
});

const formatCurrency = (value: number | null) => {
  if (value == null) return "—";
  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    minimumFractionDigits: 0,
  }).format(value);
};

export function StoreCatalog({
  slug,
  storeName,
  products,
  onlinePaymentsEnabled,
  merchantVerified = false,
  internationalCardsAvailable = false,
  usdtCheckoutAvailable = false,
  cryptoAssets,
  hours,
  bookingPolicy,
}: Props) {
  const { apiBaseUrl } = getConfig();
  const [reorderNote, setReorderNote] = useState<string | null>(null);

  const [cart, setCart] = useState<Record<number, number>>({});
  // Buyer's picks per product (one set of choices per item in the cart).
  const [itemChoices, setItemChoices] = useState<Record<number, ItemChoices>>({});
  const [optionsFor, setOptionsFor] = useState<StoreProduct | null>(null);
  const [repeatInterval, setRepeatInterval] = useState<RepeatInterval | "">("");
  const [repeatUrl, setRepeatUrl] = useState<string | null>(null);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const closeCheckout = useCallback(() => setCheckoutOpen(false), []);
  const checkoutId = useId();
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [photo, setPhoto] = useState("");
  const [preparingPhoto, setPreparingPhoto] = useState(false);
  const [photoError, setPhotoError] = useState("");
  const [requestSent, setRequestSent] = useState(false);
  const [registered, setRegistered] = useState(false);
  const [trackingUrl, setTrackingUrl] = useState<string | null>(null);
  const [trackingCopied, setTrackingCopied] = useState(false);
  const [requestMethod, setRequestMethod] = useState<"pickup" | "delivery">("pickup");
  const [neededBy, setNeededBy] = useState("");
  const [bookingDate, setBookingDate] = useState("");
  const [bookingSlot, setBookingSlot] = useState("");
  const [slots, setSlots] = useState<string[] | null>(null);
  const [slotsError, setSlotsError] = useState<string | null>(null);
  const [slotsVersion, setSlotsVersion] = useState(0);
  const [location, setLocation] = useState<CapturedLocation | null>(null);
  const [deliveryNote, setDeliveryNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [selectedCoin, setCoin] = useState("");
  const submittingRef = useRef(false);
  const [error, setError] = useState<string | null>(null);

  // Courier delivery options (buyer-pays-delivery). Empty/disabled → no fee.
  type CourierOption = {
    courier_id: string;
    service_code: string;
    name: string;
    image: string | null;
    amount: number;
    currency: string;
    delivery_eta: string | null;
    service_type: string | null;
  };
  const [deliveryOptions, setDeliveryOptions] = useState<CourierOption[]>([]);
  const [deliveryEnabled, setDeliveryEnabled] = useState(false);
  const [deliveryLoading, setDeliveryLoading] = useState(false);
  const [deliveryError, setDeliveryError] = useState<string | null>(null);
  const [deliveryRetry, setDeliveryRetry] = useState(0);
  const [selectedCourier, setSelectedCourier] = useState<CourierOption | null>(null);
  // Buyer explicitly opted out of courier delivery (service order / self-pickup).
  // When true, no courier is sent and no delivery fee is charged.
  const [declinedDelivery, setDeclinedDelivery] = useState(false);

  // Discovery: search + category filter.
  const [search, setSearch] = useState("");
  const [detailId, setDetailId] = useState<number | null>(null);
  const detail = products.find(item => item.id === detailId);
  const [failedImages, setFailedImages] = useState<Set<string>>(new Set());
  const markBroken = (url: string) => setFailedImages(previous => new Set(previous).add(url));
  const [activeCategory, setActiveCategory] = useState<string>("All");

  // "Notify me when back in stock" for a sold-out product.
  const [notifyFor, setNotifyFor] = useState<StoreProduct | null>(null);
  const [stayFor, setStayFor] = useState<StayProduct | null>(null);

  const categories = useMemo(() => {
    const set = new Set<string>();
    products.forEach((p) => p.category && set.add(p.category));
    return ["All", ...Array.from(set).sort()];
  }, [products]);

  const visibleProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (activeCategory !== "All" && p.category !== activeCategory) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        (p.description ?? "").toLowerCase().includes(q)
      );
    });
  }, [products, search, activeCategory]);

  const productById = useMemo(
    () => new Map(products.map((p) => [p.id, p])),
    [products],
  );
  const cartEntries = Object.entries(cart).filter(([, q]) => q > 0);
  const count = cartEntries.reduce((s, [, q]) => s + q, 0);
  const choicesFor = (id: number) => itemChoices[id] ?? emptyChoices();
  // Display only: the server re-prices every add-on and rejects a changed total.
  const lineUnit = (p: StoreProduct) => unitPrice(p.price ?? 0, p.option_groups, choicesFor(p.id));
  const total = Math.round(cartEntries.reduce((s, [id, q]) => {
    const p = productById.get(Number(id));
    return s + (p ? lineUnit(p) : 0) * q;
  }, 0) * 100) / 100;
  // A ₦0 cart of event tickets is a free registration: the organiser invoices it at ₦0 and pays the fee.
  const freeRegistration = count > 0 && total === 0
    && cartEntries.every(([id]) => Boolean(productById.get(Number(id))?.event));
  const payOnline = onlinePaymentsEnabled && !freeRegistration;

  const canAdd = (id: number) =>
    !submitting &&
    !asStay(productById.get(id)) &&
    Boolean(productById.get(id)?.in_stock) &&
    (cart[id] ?? 0) < MAX_PRODUCT_QUANTITY &&
    ((cart[id] ?? 0) > 0 || cartEntries.length < MAX_CART_PRODUCTS);
  const add = (id: number) => {
    if (!canAdd(id)) return;
    setCart((c) => {
      if (!c[id] && Object.values(c).filter((q) => q > 0).length >= MAX_CART_PRODUCTS) return c;
      return { ...c, [id]: Math.min(MAX_PRODUCT_QUANTITY, (c[id] ?? 0) + 1) };
    });
  };
  // Items with choices open the picker first; once in the cart, + adds more of the same choices.
  const addOrChoose = (id: number) => {
    const product = productById.get(id);
    if (product && hasOptions(product) && !((cart[id] ?? 0) > 0)) {
      if (canAdd(id)) setOptionsFor(product);
      return;
    }
    add(id);
  };
  const bookable = (p: StoreProduct) =>
    p.fulfilment_type === "service" && !onlinePaymentsEnabled && Boolean(hours && Object.keys(hours).length);
  const dec = (id: number) =>
    setCart((c) => ({ ...c, [id]: Math.max(0, (c[id] ?? 0) - 1) }));
  const remove = (id: number) => setCart((c) => ({ ...c, [id]: 0 }));
  const bundles = useMemo(() => {
    const grouped = new Map<string, StoreProduct[]>();
    products.forEach((product) => {
      if (!product.bundle_label || !product.in_stock) return;
      grouped.set(product.bundle_label, [...(grouped.get(product.bundle_label) ?? []), product]);
    });
    return Array.from(grouped.entries()).filter(([, items]) => items.length >= 2);
  }, [products]);
  const addBundle = (items: StoreProduct[]) =>
    setCart((current) => {
      const next = { ...current };
      items.forEach((item) => {
        next[item.id] = Math.min(MAX_PRODUCT_QUANTITY, (next[item.id] ?? 0) + 1);
      });
      return Object.values(next).filter((q) => q > 0).length <= MAX_CART_PRODUCTS ? next : current;
    });

  // A product QR preselects the item for either checkout or an invoice request.
  useEffect(() => {
    if (typeof window === "undefined") return;
    const pid = Number(new URLSearchParams(window.location.search).get("p"));
    if (!pid) return;
    const product = productById.get(pid);
    const stay = asStay(product);
    if (stay) {
      setStayFor(stay);
      return;
    }
    if (product && product.in_stock) {
      setCart((c) => (c[pid] ? c : { ...c, [pid]: 1 }));
      setCheckoutOpen(true);
    }
  }, [productById]);

  // "Order again" link from a tracking page: /store/{slug}?reorder={token}.
  // The token is private, so it is read once and stripped from the address bar
  // (keeps it out of analytics, shares and history); the ref survives re-runs.
  const reorderTokenRef = useRef<string | null | undefined>(undefined);
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (reorderTokenRef.current === undefined) {
      const url = new URL(window.location.href);
      reorderTokenRef.current = url.searchParams.get("reorder");
      if (reorderTokenRef.current) {
        url.searchParams.delete("reorder");
        window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
      }
    }
    const token = reorderTokenRef.current;
    if (!token) return;
    let cancelled = false;
    void (async () => {
      try {
        const res = await fetch(`${apiBaseUrl}/public/orders/${encodeURIComponent(token)}`, { cache: "no-store" });
        if (!res.ok) return;
        const order = (await res.json()) as {
          store: { slug: string | null }; lines: { product_id?: number | null; quantity: number }[];
        };
        if (cancelled || order.store.slug !== slug) return;
        const next: Record<number, number> = {};
        for (const line of order.lines) {
          const product = line.product_id ? productById.get(line.product_id) : undefined;
          if (product?.in_stock && !asStay(product) && Object.keys(next).length < MAX_CART_PRODUCTS) {
            next[product.id] = Math.min(MAX_PRODUCT_QUANTITY, (next[product.id] ?? 0) + line.quantity);
          }
        }
        if (!Object.keys(next).length) {
          setReorderNote("The items from your last order aren't available right now. Browse the store for similar items.");
          return;
        }
        setCart(next);
        setReorderNote("We added your last order. Check the items and quantities before you continue.");
        setCheckoutOpen(true);
      } catch {
        /* the store still works without the shortcut */
      }
    })();
    return () => { cancelled = true; };
  }, [apiBaseUrl, slug, productById]);

  // Deep link from a category QR: /store/{slug}?category_id={id} (rename-proof)
  // — resolve the category's CURRENT name from its id. Falls back to a legacy
  // ?category={name} link. Pre-filters the catalog to that category.
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const idRaw = params.get("category_id");
    if (idRaw) {
      const id = Number(idRaw);
      const named = products.find((p) => p.category_id === id && p.category);
      if (named?.category) {
        setActiveCategory(named.category);
        return;
      }
    }
    const raw = params.get("category");
    if (!raw) return;
    const match = categories.find(
      (c) => c.toLowerCase() === raw.trim().toLowerCase(),
    );
    if (match) setActiveCategory(match);
  }, [categories, products]);

  const cartSig = useMemo(
    () =>
      Object.entries(cart)
        .filter(([, q]) => q > 0)
        .map(([id, q]) => `${id}:${q}`)
        .join(","),
    [cart],
  );
  const noDelivery =
    cartEntries.length > 0 &&
    cartEntries.every(([id]) => {
      const ft = productById.get(Number(id))?.fulfilment_type ?? "physical";
      return ft === "service" || ft === "digital";
    });
  // A services-only request at a store with opening hours is a booking: pick a free slot.
  const bookingMinutes = noDelivery && !payOnline && hours && Object.keys(hours).length > 0
    ? cartEntries.reduce((sum, [id, q]) => {
      const p = productById.get(Number(id));
      return p?.fulfilment_type === "service" ? sum + (p.duration_minutes ?? 60) * q : sum;
    }, 0)
    : 0;
  const isBooking = bookingMinutes > 0;
  const bookingDays = useMemo(() => (hours ? openDays(hours) : []), [hours]);
  useEffect(() => {
    if (!isBooking || !bookingDate) return;
    let live = true;
    setSlots(null);
    setSlotsError(null);
    fetch(`${apiBaseUrl}/public/store/${slug}/slots?date=${bookingDate}&minutes=${bookingMinutes}`, { cache: "no-store" })
      .then(async res => {
        if (!res.ok) throw new Error();
        const data = (await res.json()) as { slots: string[] };
        if (!live) return;
        setSlots(data.slots);
        setBookingSlot(current => (data.slots.includes(current) ? current : ""));
      })
      .catch(() => { if (live) setSlotsError("Couldn't load times. Try again."); });
    return () => { live = false; };
  }, [isBooking, bookingDate, bookingMinutes, apiBaseUrl, slug, slotsVersion]);

  // Fetch live courier options once the buyer has a phone + location + items.
  // Debounced; refetched when the cart or location changes. When the store's
  // courier integration is off (or no options), delivery is simply skipped.
  useEffect(() => {
    if (
      !payOnline ||
      !checkoutOpen ||
      noDelivery ||
      customerPhone.trim().length < 6 ||
      !location ||
      cartSig === ""
    ) {
      setDeliveryOptions([]);
      setSelectedCourier(null);
      setDeclinedDelivery(false);
      setDeliveryEnabled(false);
      setDeliveryLoading(false);
      setDeliveryError(null);
      return;
    }
    const ctrl = new AbortController();
    setDeliveryLoading(true);
    setDeliveryError(null);
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`${apiBaseUrl}/public/store/${slug}/delivery-quote`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          cache: "no-store",
          signal: ctrl.signal,
          body: JSON.stringify({
            customer_name: customerName.trim() || "Customer",
            customer_phone: customerPhone.trim(),
            customer_lat: location.lat,
            customer_lng: location.lng,
            items: cartEntries.map(([id, q]) => ({
              product_id: Number(id),
              quantity: q,
            })),
          }),
        });
        if (!res.ok) {
          throw new Error("Could not load delivery options. Please retry or choose self-pickup.");
        }
        const data = (await res.json()) as {
          enabled?: boolean;
          options?: CourierOption[];
        };
        if (ctrl.signal.aborted) return;
        setDeliveryEnabled(Boolean(data.enabled));
        const opts = data.options ?? [];
        setDeliveryOptions(opts);
        // Keep the buyer's prior choice if it's still offered; otherwise leave
        // it unselected so they consciously pick a courier (we only *advise*
        // the cheapest via a badge — we never choose for them).
        setSelectedCourier((prev) =>
          prev
            ? opts.find(
            (o) =>
              o.courier_id === prev.courier_id &&
              o.service_code === prev.service_code,
          ) ?? null
            : null,
        );
      } catch {
        if (ctrl.signal.aborted) return;
        setDeliveryOptions([]);
        setSelectedCourier(null);
        setDeliveryError("Could not load delivery options. Please retry or choose self-pickup.");
      } finally {
        if (!ctrl.signal.aborted) setDeliveryLoading(false);
      }
    }, 500);
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [payOnline, checkoutOpen, customerPhone, location, cartSig, slug, apiBaseUrl, noDelivery, deliveryRetry]);

  const deliveryFee = payOnline ? selectedCourier?.amount ?? 0 : 0;
  // Automatic packaging: ONE flat pack per order — the highest pack price among
  // items in the cart whose category carries a pack fee. Mirrors the backend.
  const packFee = (() => {
    const prices = cartEntries
      .map(([id]) => productById.get(Number(id))?.pack_price ?? 0)
      .filter((v) => v > 0);
    return prices.length ? Math.max(...prices) : 0;
  })();
  // The buyer pays a small service fee on top of the goods so the seller keeps
  // the full listed price. Mirrors the backend charge (3%, min ₦20, capped).
  const serviceFee = payOnline ? storefrontFee(total + packFee) : 0;
  const grandTotal = total + packFee + serviceFee + deliveryFee;
  const totalKobo = Math.round(grandTotal * 100);
  const choices = payOnline && totalKobo >= 50_000 && totalKobo <= 1_000_000_000 && totalKobo % 100 === 0
    ? (cryptoAssets ?? (usdtCheckoutAvailable ? ["USDT"] : [])).filter(isCoin) : [];
  const coin = isCoin(selectedCoin) && choices.includes(selectedCoin) ? selectedCoin : "";
  const unavailableCoin = payOnline && Boolean(selectedCoin && !coin);
  const cheapestAmount = deliveryOptions.length
    ? Math.min(...deliveryOptions.map((o) => o.amount))
    : 0;

  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos" }).format(new Date());
  const optionsHint = cartEntries.reduce<string | null>((found, [id]) => {
    const p = productById.get(Number(id));
    if (found || !p || !hasOptions(p)) return found;
    const problem = choicesError(p, choicesFor(p.id), { today, hasPhoto: payOnline ? undefined : Boolean(photo) });
    return problem && `${p.name}: ${problem}`;
  }, null);
  const photoQuestions = cartEntries.flatMap(([id]) =>
    (productById.get(Number(id))?.checkout_questions ?? []).filter((q) => q.type === "photo"));
  const repeatEligible = cartEntries.length > 0
    && cartEntries.every(([id]) => Boolean(productById.get(Number(id))?.allow_repeat));
  const repeat = repeatEligible ? repeatInterval : "";

  const phone = customerPhone.trim();
  const email = customerEmail.trim();
  const contactHint = !phone && !email ? "Enter a phone number or email for your invoice."
    : phone && !/^\+?\d{6,15}$/.test(phone.replace(/[\s()-]/g, "")) ? "Check your phone number."
    : email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? "Check your email address." : null;
  const neededByTime = neededBy ? new Date(neededBy).getTime() : null;
  const requestHint = (isBooking && !bookingSlot ? "Choose a date and time for your booking." : null)
    ?? contactHint
    ?? (!noDelivery && requestMethod === "delivery" && deliveryNote.trim().length < 4 ? "Add your delivery address." : null)
    ?? (neededByTime !== null && !(neededByTime > Date.now()) ? "Choose a future date and time." : null);
  const readyForPayment =
    phone.length >= 6 &&
    // Service/digital orders need no delivery details; physical orders do.
    (noDelivery ||
      (location != null &&
        !deliveryLoading &&
        // A delivery address / landmark is required (the GPS pin may not be
        // where the buyer wants delivery).
        deliveryNote.trim().length >= 4 &&
        // If the store offers couriers, the buyer must either pick one or
        // explicitly opt out of delivery (self-pickup).
        (declinedDelivery ||
          (!deliveryError &&
            (!deliveryEnabled ||
              deliveryOptions.length === 0 ||
              selectedCourier != null)))));

  const canSubmit = count > 0 && (total > 0 || freeRegistration) && !submitting && Boolean(customerName.trim())
    && !optionsHint && (payOnline ? readyForPayment : !requestHint && !preparingPhoto && !photoError);
  const checkoutHint = !count
    ? "Add a product to continue."
    : optionsHint
      ? optionsHint
    : !customerName.trim()
      ? "Enter your name to continue."
      : !payOnline ? requestHint
      : phone.length < 6
        ? "Enter your phone number to continue."
        : !noDelivery && !location
          ? "Share your location to continue."
          : !noDelivery && deliveryNote.trim().length < 4
            ? "Add your delivery address and a landmark to continue."
            : !noDelivery && deliveryLoading
              ? "Wait for delivery options to finish loading."
              : !canSubmit && !submitting
                ? "Check your order and choose a delivery option to continue."
                : null;

  const submitOrder = async () => {
    if (!canSubmit || unavailableCoin || submittingRef.current) return;
    if (!freeRegistration && Math.round((total + packFee) * 100) < MIN_SALE_NAIRA * 100) {
      setError(`Minimum order before fees and delivery is ₦${MIN_SALE_NAIRA}.`);
      return;
    }
    submittingRef.current = true;
    setSubmitting(true);
    setError(null);
    try {
      const action = payOnline ? "order" : "requests";
      const res = await fetch(`${apiBaseUrl}/public/store/${slug}/${action}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        body: JSON.stringify({
          customer_name: customerName.trim(),
          customer_phone: phone || null,
          ...(payOnline ? {
            customer_lat: location?.lat,
            customer_lng: location?.lng,
            delivery_note: deliveryNote.trim(),
            ...(coin === "USDT" ? { usdt_checkout: true } : coin ? { crypto_asset: coin } : {}),
            delivery_courier_id: selectedCourier?.courier_id,
            delivery_service_code: selectedCourier?.service_code,
          } : {
            customer_email: email || null,
            ...(photo && { reference_photo: photo }),
            ...(!noDelivery && { fulfilment_method: requestMethod }),
            ...(!noDelivery && requestMethod === "delivery" && { delivery_address: deliveryNote.trim() }),
            ...(isBooking
              ? { needed_by: `${bookingDate}T${bookingSlot}:00+01:00` }
              : neededBy && { needed_by: new Date(neededBy).toISOString() }),
          }),
          expected_total_kobo: totalKobo,
          ...(repeat && { repeat_interval: repeat }),
          items: cartEntries.map(([id, q]) => {
            const product = productById.get(Number(id));
            return {
              product_id: Number(id),
              quantity: q,
              ...(product && hasOptions(product) && toPayload(product, choicesFor(product.id))),
            };
          }),
        }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { detail?: unknown };
        const detail = typeof data.detail === "string"
          ? data.detail
          : Array.isArray(data.detail)
            ? data.detail.flatMap((item: unknown) =>
                item && typeof item === "object" && "msg" in item && typeof item.msg === "string"
                  ? [item.msg]
                  : [],
              ).join(". ")
            : null;
        if (res.status === 409 && isBooking) {
          // Someone took the slot first: reload the free times.
          setBookingSlot("");
          setSlotsVersion(v => v + 1);
        }
        throw new Error(detail || (payOnline ? "Could not place your order. Please try again." : "Could not send your request. Please try again."));
      }
      const data = (await res.json()) as {
        received?: boolean;
        authorization_url?: string;
        delivery_code?: string;
        invoice_id?: string;
        tracking_url?: string | null;
        repeat_url?: string | null;
        registered?: boolean;
      };
      if (!payOnline) {
        if (data.received !== true) throw new Error("Could not confirm your request.");
        setRegistered(data.registered === true);
        setTrackingUrl(data.tracking_url ?? null);
        setRepeatUrl(data.repeat_url ?? null);
        setItemChoices({});
        setRepeatInterval("");
        setTrackingCopied(false);
        setRequestMethod("pickup");
        setNeededBy("");
        setBookingDate("");
        setBookingSlot("");
        setSlots(null);
        setCart({});
        setCustomerName("");
        setCustomerEmail("");
        setPhoto("");
        setDeliveryNote("");
        setCustomerPhone("");
        setRequestSent(true);
        setSubmitting(false);
        submittingRef.current = false;
        setCheckoutOpen(true);
        return;
      }
      if (data.authorization_url) {
        // Held order → stash the buyer-only RELEASE code in sessionStorage so we
        // can reveal it AFTER payment (on the /pay return page). sessionStorage
        // (not localStorage) is deliberate: it survives the payment redirect
        // round-trip in this same tab but is wiped when the tab closes, so the
        // code never lingers on a shared/public device. The durable copy is the
        // buyer's WhatsApp. Note the code only ever RELEASES funds to the
        // legitimate seller, so it is not a credential an attacker can monetise.
        if (data.delivery_code && data.invoice_id) {
          try {
            window.sessionStorage.setItem(
              `suoops_release:${data.invoice_id}`,
              data.delivery_code,
            );
          } catch {
            /* storage blocked — the code still arrives via WhatsApp */
          }
        }
        window.location.href = data.authorization_url;
        return;
      }
      throw new Error("Could not start payment. Please try again.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  return (
    <>
      {!onlinePaymentsEnabled && (
        <div className="mb-4 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-center text-sm text-slate-600">
          {products.length > 0 && products.every((p) => asStay(p))
            ? "Tap Check availability, choose your dates and request to book. The host sends you an invoice. No payment is taken here."
            : "Choose items to request an invoice. You can add a reference photo and, for physical items, a delivery address. No payment is taken here."}
        </div>
      )}
      {merchantVerified && (
        <BuyerShoppingAssistant
          apiBaseUrl={apiBaseUrl}
          slug={slug}
          products={products}
          cartProductIds={cartEntries.map(([id]) => Number(id))}
          canAddToCart
          onAdd={(id) => {
            const stay = asStay(productById.get(id));
            if (stay) setStayFor(stay);
            else addOrChoose(id);
          }}
        />
      )}
      {/* Search + category filter */}
      {products.length > 0 && (
        <div className="mb-4 space-y-3">
          <input
            type="search"
            aria-label={`Search ${storeName}'s products`}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={`Search ${storeName}'s products…`}
            className="min-h-12 w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-base focus:border-brand-jade focus:outline-none focus:ring-2 focus:ring-brand-jade/20"
          />
          {categories.length > 1 && (
            <div className="flex gap-2 overflow-x-auto pb-1">
              {categories.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setActiveCategory(c)}
                  aria-pressed={activeCategory === c}
                  className={`min-h-11 max-w-[85%] shrink-0 truncate rounded-full px-4 py-2 text-sm font-medium transition ${
                    activeCategory === c
                      ? "bg-brand-evergreen text-white"
                      : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50"
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {bundles.length > 0 && activeCategory === "All" && !search.trim() && (
        <div className="mb-5 space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Shop together
          </p>
          {bundles.map(([bundleLabel, items]) => (
            <div
              key={bundleLabel}
              className="flex items-center justify-between gap-3 rounded-xl border border-brand-jade/20 bg-brand-jade/5 p-3"
            >
              <div>
                <p className="text-sm font-semibold text-slate-900">{bundleLabel}</p>
                <p className="text-xs text-slate-500">{items.map((item) => item.name).join(" + ")}</p>
              </div>
                <button
                  type="button"
                  onClick={() => addBundle(items)}
                  disabled={
                    !items.every((item) => canAdd(item.id)) ||
                    new Set([...cartEntries.map(([id]) => Number(id)), ...items.map((item) => item.id)]).size >
                      MAX_CART_PRODUCTS
                  }
                  className="shrink-0 rounded-lg bg-brand-jade px-3 py-2 text-xs font-semibold text-white disabled:opacity-50"
                >
                  Add all
                </button>
            </div>
          ))}
        </div>
      )}

      {visibleProducts.length === 0 && (
        <div role="status" className="rounded-2xl border border-dashed border-slate-200 bg-white px-6 py-10 text-center">
          <p className="font-semibold text-slate-900">
            {products.length ? "No products match your search" : "No products available yet"}
          </p>
          <p className="mt-1 text-sm text-slate-500">
            {products.length ? "Try another name or browse all categories." : "Please check back soon."}
          </p>
          {products.length > 0 && (
            <button
              type="button"
              onClick={() => { setSearch(""); setActiveCategory("All"); }}
              className="mt-4 rounded-lg bg-brand-jade px-4 py-2 text-sm font-semibold text-white"
            >
              Clear filters
            </button>
          )}
        </div>
      )}

      {count > 0 && (
        <p className="mb-3 text-xs text-slate-500">
          Up to {MAX_CART_PRODUCTS} different products and {MAX_PRODUCT_QUANTITY} of each per order. Review quantities in your cart.
        </p>
      )}
      <div className="grid grid-cols-2 gap-3 pb-5 sm:grid-cols-3 sm:gap-5 lg:grid-cols-4">
        {visibleProducts.map((p) => {
          const qty = cart[p.id] ?? 0;
          return (
            <div
              key={p.id}
              className="flex min-w-0 flex-col overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-100"
            >
              <button type="button" aria-label={`View details for ${p.name}`} aria-haspopup="dialog"
                onClick={() => setDetailId(p.id)} className="aspect-square w-full overflow-hidden bg-slate-100 focus-visible:outline-offset-[-3px]">
                {p.image_url && !failedImages.has(p.image_url) ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={p.image_url}
                    onError={event => markBroken(event.currentTarget.getAttribute("src") ?? "")}
                    alt={p.name}
                    className="h-full w-full object-cover"
                    loading="lazy"
                    decoding="async"
                    width={360}
                    height={360}
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-slate-300">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="h-10 w-10">
                      <rect x="3" y="3" width="18" height="18" rx="2" />
                      <circle cx="8.5" cy="8.5" r="1.5" />
                      <path d="m21 15-5-5L5 21" />
                    </svg>
                  </div>
                )}
              </button>
              <div className="flex min-w-0 flex-1 flex-col break-words p-2.5 sm:p-3">
                <h2 className="line-clamp-2 text-base font-semibold text-slate-900">{p.name}</h2>
                {p.event && (
                  <p className="mt-1 text-xs font-medium text-slate-700">
                    {p.event.starts_label}{eventWhere(p.event) && <span className="block truncate font-normal">{eventWhere(p.event)}</span>}
                  </p>
                )}
                {p.description && (
                  <p className="mt-1 line-clamp-2 text-xs text-slate-500">{p.description}</p>
                )}
                <div className="mt-auto flex flex-wrap items-center justify-between gap-1 pt-2">
                  <span className="min-w-0">
                    <span className="text-sm font-bold text-brand-evergreen">
                      {formatCurrency(p.price)}
                      {p.unit ? (
                        <span className="text-[10px] font-normal text-slate-400">/{p.unit}</span>
                      ) : null}
                    </span>
                    {(p.discount_percent ?? 0) > 0 && (
                      <span className="ml-1 text-[10px] text-slate-400 line-through">
                        {formatCurrency(p.original_price ?? null)}
                      </span>
                    )}
                  </span>
                  {p.in_stock ? <span className="text-xs text-emerald-800">In stock</span> : (
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                      {unavailableLabel(p)}
                    </span>
                  )}
                </div>

                {asStay(p) && p.in_stock ? (
                  <button
                    type="button"
                    onClick={() => setStayFor(asStay(p))}
                    className="mt-2 min-h-11 rounded-xl bg-brand-evergreen py-2 text-sm font-semibold text-white transition hover:bg-brand-jadeHover"
                  >
                    {STAY_CTA}
                  </button>
                ) : p.in_stock ? (
                  qty > 0 ? (
                    <div className="mt-2 flex items-center justify-between rounded-lg bg-brand-jade/10 py-1 [&_button]:h-11 [&_button]:w-11">
                      <button
                        type="button"
                        onClick={() => dec(p.id)}
                        aria-label={`Remove one ${p.name}`}
                        disabled={submitting}
                        className="h-10 w-10 rounded-md bg-white text-sm font-bold text-brand-jade shadow-sm disabled:opacity-50"
                      >
                        −
                      </button>
                      <span className="text-sm font-semibold text-brand-jade">{qty}</span>
                      <button
                        type="button"
                        onClick={() => add(p.id)}
                        aria-label={`Add one ${p.name}`}
                        disabled={!canAdd(p.id)}
                        className="h-10 w-10 rounded-md bg-white text-sm font-bold text-brand-jade shadow-sm disabled:opacity-50"
                      >
                        +
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        addOrChoose(p.id);
                        if (bookable(p) && !hasOptions(p)) setCheckoutOpen(true);
                      }}
                      disabled={!canAdd(p.id)}
                      className="mt-2 min-h-11 rounded-xl bg-brand-evergreen py-2 text-sm font-semibold text-white transition hover:bg-brand-jadeHover disabled:opacity-50"
                    >
                      {bookable(p) ? "Book" : "Add"}
                    </button>
                  )
                ) : salesClosed(p) ? null : (
                  <button
                    type="button"
                    onClick={() => setNotifyFor(p)}
                    className="mt-2 min-h-11 rounded-xl border border-slate-200 py-2 text-sm font-semibold text-slate-600 transition hover:bg-slate-50"
                  >
                    Notify me
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <StayBooking slug={slug} product={stayFor} onlinePaymentsEnabled={onlinePaymentsEnabled} onClose={() => setStayFor(null)} />


      <Drawer open={!!detail} onClose={() => setDetailId(null)} title={detail?.name ?? "Product details"} size="max-w-md">
        {detail && <div className="space-y-4 break-words">
          {detail.image_url && !failedImages.has(detail.image_url) && (
            // eslint-disable-next-line @next/next/no-img-element
            <img alt={detail.name} src={detail.image_url} onError={event => markBroken(event.currentTarget.getAttribute("src") ?? "")}
              className="aspect-square max-h-80 w-full rounded-2xl bg-slate-50 object-contain" />
          )}
          <p className="text-xl font-bold">{formatCurrency(detail.price)} {detail.unit && <span className="text-sm font-normal">/ {detail.unit}</span>}</p>
          {(detail.discount_percent ?? 0) > 0 && <p className="text-emerald-800">
            <s>{formatCurrency(detail.original_price ?? null)}</s> · {detail.discount_percent}% off
          </p>}
          {detail.event && <p className="font-semibold">
            {detail.event.starts_label}{eventWhere(detail.event) && ` · ${eventWhere(detail.event)}`}
          </p>}
          <p>{detail.in_stock ? "In stock" : unavailableLabel(detail)}{detail.category && ` · ${detail.category}`}</p>
          {detail.description && <p className="whitespace-pre-wrap">{detail.description}</p>}
          {detail.stay && <p className="text-sm">
            Check-in from {detail.stay.check_in_time} · Check-out by {detail.stay.check_out_time}
            {detail.stay.max_guests ? ` · Sleeps ${detail.stay.max_guests}` : ""}
            {detail.stay.min_nights > 1 ? ` · Minimum ${detail.stay.min_nights} nights` : ""}
          </p>}
          {detail.in_stock && asStay(detail) && <button type="button"
            className="min-h-12 w-full rounded-xl bg-brand-evergreen font-semibold text-white"
            onClick={() => { setStayFor(asStay(detail)); setDetailId(null); }}>{STAY_CTA}</button>}
          {detail.in_stock && !asStay(detail) && <button type="button" disabled={!canAdd(detail.id)}
            className="min-h-12 w-full rounded-xl bg-brand-evergreen font-semibold text-white disabled:opacity-50"
            onClick={() => { addOrChoose(detail.id); setDetailId(null); }}>Add to cart</button>}
          {!detail.in_stock && !salesClosed(detail) && <button type="button" className="min-h-12 w-full rounded-xl border font-semibold"
            onClick={() => { setDetailId(null); setNotifyFor(detail); }}>Notify me when available</button>}
        </div>}
      </Drawer>
      {count > 0 && (
        <div hidden={checkoutOpen || !!detail || !!notifyFor || !!stayFor || !!optionsFor} className="sticky bottom-0 z-40 border-t border-slate-200 bg-white p-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))] shadow-[0_-4px_20px_rgba(0,0,0,0.06)]">
          <button
            type="button"
            onClick={() => { setRequestSent(false); setRegistered(false); setCheckoutOpen(true); }}
            className="mx-auto flex w-full max-w-3xl flex-wrap items-center justify-between gap-2 rounded-xl bg-brand-evergreen px-4 py-3 text-sm font-semibold text-white shadow-lg transition hover:bg-brand-jadeHover"
          >
            <span>
              {count} item{count > 1 ? "s" : ""} · {formatCurrency(total)} subtotal
            </span>
            <span>{payOnline ? "Checkout" : "Review request"} →</span>
          </button>
          {payOnline && <p className="mt-1 text-center text-xs text-slate-600">Review fees{!noDelivery && " and delivery options"} before paying.</p>}
        </div>
      )}

      {/* Checkout modal */}
      <Drawer open={checkoutOpen} onClose={closeCheckout} title={payOnline ? "Your order" : registered || freeRegistration ? "Free registration" : "Invoice request"} size="max-w-md">
          {requestSent ? <div>
            <p role="status">{registered
              ? "You're registered. Your tickets and ₦0 invoice receipt are on their way to your WhatsApp or email."
              : "Request sent. The seller can now review it and send your invoice. No payment was taken."}</p>
            {trackingUrl && <div className="mt-4 rounded-xl bg-slate-50 p-4 text-sm">
              <p className="font-semibold text-slate-900">Track your order</p>
              <p className="mt-1 text-slate-600">Save this link to see when your invoice is sent and your order is ready. For WhatsApp updates from SuoOps, send the prepared message.</p>
              <div className="mt-3 flex flex-wrap gap-3">
                <a href={trackingUrl} className="inline-flex min-h-11 items-center rounded-lg bg-slate-900 px-4 font-semibold text-white">Open tracking page</a>
                <a href={orderUpdatesLink(trackingUrl, storeName)} target="_blank" rel="noopener noreferrer"
                  className="inline-flex min-h-11 items-center rounded-lg border border-slate-300 px-4 font-semibold">Get updates on WhatsApp</a>
                <button type="button" className="min-h-11 font-semibold underline" onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(trackingUrl);
                    setTrackingCopied(true);
                  } catch {
                    setTrackingCopied(false);
                  }
                }}>{trackingCopied ? "Link copied" : "Copy link"}</button>
              </div>
            </div>}
            {repeatUrl && <div className="mt-4 rounded-xl bg-emerald-50 p-4 text-sm">
              <p className="font-semibold text-slate-900">Repeat order set up</p>
              <p className="mt-1 text-slate-600">Each repeat comes with its own invoice to pay, sent to you by WhatsApp or email. Use this link to skip the next one or stop any time.</p>
              <a href={repeatUrl} className="mt-3 inline-flex min-h-11 items-center rounded-lg border border-slate-300 px-4 font-semibold">Manage repeat order</a>
            </div>}
            <button type="button" onClick={closeCheckout} className="mt-3 min-h-11 font-semibold underline">Continue shopping</button>
          </div> :
          <fieldset disabled={submitting}>
            {reorderNote && <p role="status" className="mb-3 rounded-lg bg-slate-50 p-3 text-sm text-slate-700">{reorderNote}</p>}
            {count === 0 && (
              <div className="mb-4 rounded-xl bg-slate-50 p-5 text-center">
                <p className="font-semibold text-slate-900">Your cart is empty</p>
                <button type="button" onClick={closeCheckout} className="mt-2 text-sm font-semibold text-brand-jade underline">
                  Continue shopping
                </button>
              </div>
            )}
            <div className="mb-4 space-y-2">
              <div className="max-h-60 space-y-3 overflow-auto">
              {cartEntries.map(([id, q]) => {
                const p = productById.get(Number(id));
                if (!p) return null;
                return (
                  <div key={id} className="rounded-xl border border-slate-200 p-3 text-sm">
                    <div className="flex items-start justify-between gap-3">
                      <span className="min-w-0 break-words font-medium text-slate-700">{p.name}</span>
                      <span className="shrink-0 font-semibold text-slate-900">{formatCurrency(lineUnit(p) * q)}</span>
                    </div>
                    {hasOptions(p) && (
                      <div className="mt-1 flex items-start justify-between gap-3 text-xs text-slate-600">
                        <span className="min-w-0 break-words">{describeChoices(p, choicesFor(p.id)) || "No choices yet"}</span>
                        <button type="button" onClick={() => setOptionsFor(p)} className="shrink-0 font-semibold text-brand-jade underline">
                          {itemChoices[p.id] ? "Change" : "Choose"}
                        </button>
                      </div>
                    )}
                    <div className="mt-2 flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <button type="button" onClick={() => dec(p.id)} aria-label={`Remove one ${p.name}`} className="h-10 w-10 rounded-lg bg-slate-100 font-bold">−</button>
                        <span aria-label={`${p.name} quantity`}>{q}</span>
                        <button type="button" onClick={() => add(p.id)} disabled={!canAdd(p.id)} aria-label={`Add one ${p.name}`} className="h-10 w-10 rounded-lg bg-slate-100 font-bold disabled:opacity-40">+</button>
                      </div>
                      <button type="button" onClick={() => remove(p.id)} aria-label={`Remove ${p.name} from order`} className="p-2 text-xs font-medium text-rose-700 underline">Remove</button>
                    </div>
                  </div>
                );
              })}
              </div>
              <div className="flex items-center justify-between border-t border-dashed border-slate-200 pt-2 text-sm">
                <span className="text-slate-600">Subtotal</span>
                <span className="text-slate-900">{formatCurrency(total)}</span>
              </div>
              {packFee > 0 && (
                <div className="flex items-center justify-between text-sm">
                  <span className="text-slate-600">Packaging</span>
                  <span className="text-slate-900">{formatCurrency(packFee)}</span>
                </div>
              )}
              {serviceFee > 0 && (
                <div className="flex items-center justify-between text-sm">
                  <span className="text-slate-600">Service fee</span>
                  <span className="text-slate-900">{formatCurrency(serviceFee)}</span>
                </div>
              )}
              {payOnline && selectedCourier && (
                <div className="flex items-center justify-between text-sm">
                  <span className="text-slate-600">
                    Delivery ({selectedCourier.name})
                  </span>
                  <span className="text-slate-900">
                    {formatCurrency(selectedCourier.amount)}
                  </span>
                </div>
              )}
              {payOnline && !noDelivery && !selectedCourier && <p className="text-sm text-slate-600">
                {declinedDelivery ? "Self-pickup · No courier fee" : !location || deliveryLoading || deliveryError || customerPhone.trim().length < 6
                  ? "Delivery is not included yet. Check delivery options below." : deliveryOptions.length ? "Select delivery or pickup for the final total." : "No courier fee included. Arrange collection with the store."}
              </p>}
              <div className="flex items-center justify-between pt-1 text-sm font-bold">
                <span>{!payOnline ? "Requested total" : !noDelivery && !selectedCourier && !declinedDelivery && !canSubmit ? "Before delivery" : "Total"}</span>
                <span>{formatCurrency(grandTotal)}</span>
              </div>
            </div>

            {repeatEligible && (
              <div className="mb-4 rounded-xl border border-slate-200 p-3">
                <label htmlFor={`${checkoutId}-repeat`} className="mb-1 block text-xs font-medium text-slate-700">Order this regularly?</label>
                <select
                  id={`${checkoutId}-repeat`}
                  value={repeatInterval}
                  onChange={(e) => setRepeatInterval(e.target.value as RepeatInterval | "")}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm"
                >
                  <option value="">Just this once</option>
                  {(Object.keys(REPEAT_LABELS) as RepeatInterval[]).map((key) => (
                    <option key={key} value={key}>{`Repeat ${REPEAT_LABELS[key].toLowerCase()}`}</option>
                  ))}
                </select>
                {repeat && <p className="mt-1 text-xs text-slate-600">
                  We&apos;ll place the same order {REPEAT_LABELS[repeat].toLowerCase()} at that day&apos;s prices and send you an invoice for each one. It starts {onlinePaymentsEnabled ? "once you pay for this order" : "once the store sends your first invoice"}. Skip or stop any time.
                </p>}
              </div>
            )}

            <div className="space-y-3">
              <div>
              <label htmlFor={`${checkoutId}-name`} className="mb-1 block text-xs font-medium text-slate-700">Your name</label>
              <input
                id={`${checkoutId}-name`}
                type="text"
                autoComplete="name"
                maxLength={100}
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Your name"
                className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm focus:border-brand-jade focus:outline-none focus:ring-2 focus:ring-brand-jade/20"
              />
              </div>
              <div>
              <label htmlFor={`${checkoutId}-phone`} className="mb-1 block text-xs font-medium text-slate-700">Phone number</label>
              <input
                id={`${checkoutId}-phone`}
                type="tel"
                autoComplete="tel"
                maxLength={20}
                inputMode="tel"
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                placeholder="Your phone (e.g. 08012345678)"
                className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm focus:border-brand-jade focus:outline-none focus:ring-2 focus:ring-brand-jade/20"
              />
              <p className="mt-1 text-[11px] text-slate-500">Use a number you can receive order updates on.</p>
              </div>
              {!payOnline ? (
                <div>
                  <label htmlFor={`${checkoutId}-email`} className="mb-1 block text-xs font-medium text-slate-700">Email address</label>
                  <input id={`${checkoutId}-email`} type="email" autoComplete="email" maxLength={254}
                    value={customerEmail} onChange={event => setCustomerEmail(event.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm" />
                  <p className="mt-2 text-sm text-slate-600">Enter a phone number or email to receive your invoice. No payment is taken now.</p>
                  <label htmlFor={`${checkoutId}-photo`} className="mb-1 mt-4 block text-xs font-medium text-slate-700">{photoQuestions.length
                    ? `${photoQuestions.map((q) => q.label).join(" / ")}${photoQuestions.some((q) => q.required) ? "" : " (optional)"}`
                    : "Reference photo (optional)"}</label>
                  <p className="mb-2 text-sm text-slate-600">Show the seller what you want. Your selected items determine the price. JPEG, PNG or WebP up to 5 MB.</p>
                  <input id={`${checkoutId}-photo`} type="file" accept="image/jpeg,image/png,image/webp"
                    className="w-full text-sm" disabled={preparingPhoto || submitting}
                    onChange={async event => {
                      const file = event.target.files?.[0];
                      if (!file) return;
                      event.target.value = "";
                      setPreparingPhoto(true);
                      setPhotoError("");
                      setPhoto("");
                      try {
                        setPhoto(await preparePhoto(file));
                      } catch (error) {
                        setPhotoError(error instanceof Error && !(error instanceof DOMException) ? error.message : "Cannot read this photo. Choose another.");
                      } finally {
                        setPreparingPhoto(false);
                      }
                    }} />
                  {preparingPhoto && <p role="status">Preparing photo…</p>}
                  {photoError && <p role="alert">{photoError}</p>}
                  {photo && <Image unoptimized src={`data:image/jpeg;base64,${photo}`} width={160} height={160} alt="Reference photo preview" className="mt-2 h-40 object-contain" />}
                  {(photo || photoError) && <button type="button" className="min-h-11 underline" disabled={submitting}
                    onClick={() => { setPhoto(""); setPhotoError(""); }}>Remove photo</button>}
                  {!noDelivery && <fieldset className="mt-4">
                    <legend className="mb-1 text-xs font-medium text-slate-700">How will you get your order?</legend>
                    <div className="flex gap-4">
                      {(["pickup", "delivery"] as const).map(method => (
                        <label key={method} className="flex min-h-11 items-center gap-2 text-sm">
                          <input type="radio" name={`${checkoutId}-method`} value={method}
                            checked={requestMethod === method} onChange={() => setRequestMethod(method)} />
                          {method === "pickup" ? "Pickup" : "Delivery"}
                        </label>
                      ))}
                    </div>
                    {requestMethod === "delivery" && <>
                      <label htmlFor={`${checkoutId}-request-address`} className="mb-1 mt-2 block text-xs font-medium text-slate-700">Delivery address</label>
                      <textarea id={`${checkoutId}-request-address`} autoComplete="street-address" rows={2} maxLength={200}
                        placeholder="Street, area, city and nearest landmark"
                        className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm"
                        value={deliveryNote} onChange={event => setDeliveryNote(event.target.value)} />
                      <p className="mt-1 text-sm text-slate-600">The seller will confirm any delivery fee before invoicing.</p>
                    </>}
                  </fieldset>}
                  {isBooking ? <fieldset className="mt-4">
                    <legend className="mb-1 block text-xs font-medium text-slate-700">Choose a day and time ({bookingMinutes} min, Lagos time)</legend>
                    <div role="radiogroup" aria-label="Booking day" className="flex gap-2 overflow-x-auto pb-1">
                      {bookingDays.map(day => <button key={day} type="button" role="radio" aria-checked={bookingDate === day}
                        onClick={() => { setBookingDate(day); setBookingSlot(""); }}
                        className={`min-h-11 shrink-0 rounded-lg border px-3 text-sm ${bookingDate === day ? "border-brand-jade bg-brand-jade/10 font-semibold" : "border-slate-200"}`}>
                        {dayLabel(day)}
                      </button>)}
                    </div>
                    {bookingDate && (slotsError ? <p role="alert" className="mt-2 text-xs text-amber-700">{slotsError}</p>
                      : slots === null ? <p className="mt-2 text-xs text-slate-500">Loading free times…</p>
                      : slots.length === 0 ? <p className="mt-2 text-xs text-slate-600">No free times on this day. Choose another day.</p>
                      : <div role="radiogroup" aria-label="Booking time" className="mt-2 grid grid-cols-4 gap-2">
                        {slots.map(slot => <button key={slot} type="button" role="radio" aria-checked={bookingSlot === slot}
                          onClick={() => setBookingSlot(slot)}
                          className={`min-h-11 rounded-lg border text-sm ${bookingSlot === slot ? "border-brand-jade bg-brand-jade text-white font-semibold" : "border-slate-200"}`}>
                          {slot}
                        </button>)}
                      </div>)}
                    <p className="mt-2 text-xs text-slate-600">Only free times are shown. {storeName} confirms your booking by sending the invoice.</p>
                    {bookingPolicy && <div className="mt-2 rounded-lg bg-slate-50 p-3 text-xs text-slate-700" aria-label="Booking terms">
                      <p className="font-semibold">Booking terms</p>
                      {bookingPolicy.cancellation_policy && <p className="mt-1 whitespace-pre-line">{bookingPolicy.cancellation_policy}</p>}
                      <p className="mt-1">{bookingPolicy.summary}</p>
                      {bookingPolicy.reminders && <p className="mt-1">We&apos;ll remind you the day before and a couple of hours before.</p>}
                    </div>}
                  </fieldset> : <>
                  <label htmlFor={`${checkoutId}-needed-by`} className="mb-1 mt-4 block text-xs font-medium text-slate-700">
                    {noDelivery ? "Preferred date and time (optional)" : "When do you need it? (optional)"}
                  </label>
                  {noDelivery && hours && Object.keys(hours).length > 0 && <p className="mb-1 text-xs text-slate-600">
                    Open {Object.keys(hours).sort().map(day => `${DAYS[Number(day)]} ${hours[day].open}–${hours[day].close}`).join(", ")} (Lagos time). The seller confirms your booking by sending the invoice.
                  </p>}
                  <input id={`${checkoutId}-needed-by`} type="datetime-local" value={neededBy}
                    min={new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16)}
                    onChange={event => setNeededBy(event.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm" />
                  </>}
                </div>
              ) : noDelivery ? (
                <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-[11px] text-emerald-700">
                  ✓ No delivery needed — this is a service/digital order. Your
                  Report any problem promptly. Only
                  confirm when the work or digital item has been received as agreed.
                </div>
              ) : (
              <>
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                <p className="text-xs font-medium text-slate-700">Your delivery location</p>
                <p className="mb-2 text-[11px] text-slate-500">
                  Couriers use this GPS pin for your delivery quote and destination.
                  Capture it where you want to receive your order.
                </p>
                <CurrentLocationCapture
                  onCapture={setLocation}
                  ctaLabel="Share my current location"
                />
              </div>

              {location &&
                customerPhone.trim().length >= 6 &&
                (deliveryLoading || deliveryError || deliveryOptions.length > 0) && (
                  <div className="rounded-lg border border-slate-200 bg-white p-3">
                    <p className="text-xs font-medium text-slate-700">
                      Choose your courier
                    </p>
                    {!deliveryLoading &&
                      !deliveryError &&
                      !selectedCourier &&
                      !declinedDelivery &&
                      deliveryOptions.length > 0 && (
                        <p className="mt-0.5 text-[11px] text-amber-600">
                          Tap an option to continue — or choose “I don’t need
                          delivery”.
                        </p>
                      )}
                    {deliveryLoading ? (
                      <p className="mt-2 text-[11px] text-slate-500">
                        Fetching courier options…
                      </p>
                    ) : (
                      <div className="mt-2 space-y-2">
                        {deliveryError && (
                          <div>
                            <p role="alert" className="text-xs text-rose-700">
                              {deliveryError}
                            </p>
                            <button
                              type="button"
                              onClick={() => setDeliveryRetry((value) => value + 1)}
                              className="mt-2 text-xs font-semibold text-brand-jade underline"
                            >
                              Retry delivery options
                            </button>
                          </div>
                        )}
                        {deliveryOptions.map((o) => {
                          const sel =
                            selectedCourier?.courier_id === o.courier_id &&
                            selectedCourier?.service_code === o.service_code;
                          return (
                            <button
                              key={`${o.courier_id}:${o.service_code}`}
                              type="button"
                              aria-pressed={sel}
                              onClick={() => {
                                setSelectedCourier(o);
                                setDeclinedDelivery(false);
                              }}
                              className={`flex w-full items-center gap-3 rounded-xl border-2 p-2.5 text-left transition ${
                                sel
                                  ? "border-brand-jade bg-brand-jade/5"
                                  : "border-slate-200 hover:bg-slate-50"
                              }`}
                            >
                              {o.image ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img
                                  src={o.image}
                                  alt={o.name}
                                  className="h-8 w-8 rounded object-contain"
                                />
                              ) : (
                                <div className="flex h-8 w-8 items-center justify-center rounded bg-slate-100 text-sm">
                                  🚚
                                </div>
                              )}
                              <div className="min-w-0 flex-1">
                                <p className="flex items-center gap-1.5 truncate text-sm font-semibold text-slate-900">
                                  {o.name}
                                  {deliveryOptions.length > 1 &&
                                    o.amount === cheapestAmount && (
                                      <span className="shrink-0 rounded-full bg-brand-jade/10 px-1.5 py-0.5 text-[10px] font-semibold text-brand-jade">
                                        Cheapest
                                      </span>
                                    )}
                                </p>
                                {o.delivery_eta && (
                                  <p className="text-[11px] text-slate-500">
                                    {o.delivery_eta}
                                  </p>
                                )}
                              </div>
                              <span className="shrink-0 text-sm font-bold text-brand-jade">
                                {formatCurrency(o.amount)}
                              </span>
                            </button>
                          );
                        })}
                        {/* Opt-out: service orders or buyers who self-pickup. */}
                        <button
                          type="button"
                          aria-pressed={declinedDelivery}
                          onClick={() => {
                            setDeclinedDelivery(true);
                            setSelectedCourier(null);
                          }}
                          className={`flex w-full items-center gap-3 rounded-xl border-2 p-2.5 text-left transition ${
                            declinedDelivery
                              ? "border-brand-jade bg-brand-jade/5"
                              : "border-slate-200 hover:bg-slate-50"
                          }`}
                        >
                          <div className="flex h-8 w-8 items-center justify-center rounded bg-slate-100 text-sm">
                            🖐️
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-semibold text-slate-900">
                              I don’t need delivery
                            </p>
                            <p className="text-[11px] text-slate-500">
                              No courier will be booked. Arrange collection with the seller.
                            </p>
                          </div>
                          <span className="shrink-0 text-sm font-bold text-slate-500">
                            ₦0 courier fee
                          </span>
                        </button>
                      </div>
                    )}
                  </div>
                )}
              <div>
                <label htmlFor={`${checkoutId}-address`} className="mb-1 block text-xs font-medium text-slate-700">
                  Delivery address &amp; landmark
                </label>
                <textarea
                  id={`${checkoutId}-address`}
                  value={deliveryNote}
                  onChange={(e) => setDeliveryNote(e.target.value.slice(0, 200))}
                  rows={2}
                  placeholder="Full delivery address + landmark — e.g. 12 Bourdillon Rd, Ikoyi; blue gate, call on arrival"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm focus:border-brand-jade focus:outline-none focus:ring-2 focus:ring-brand-jade/20"
                />
                <p className="mt-1 text-[11px] text-slate-500">
                  Use the address at your captured location. Add the building,
                  gate or landmark so the courier can find you.
                </p>
              </div>
              </>
              )}
            </div>

            {error && (
              <p role="alert" className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700">{error}</p>
            )}

            {checkoutHint && (
              <p id={`${checkoutId}-hint`} role="status" className="mt-3 text-xs text-slate-600">{checkoutHint}</p>
            )}
            {unavailableCoin && <div role="alert" className="mt-3 text-sm">
              {selectedCoin} is unavailable for this total. Adjust the order or{" "}
              <button type="button" className="underline" onClick={() => setCoin("")}>switch to naira</button>.
            </div>}
            {payOnline && !selectedCoin && (
              <p className="mt-3 text-sm text-slate-700">
                Paystack adds its processing fee to the order total at checkout. Review the final amount before confirming.
              </p>
            )}
            <button
              type="button"
              onClick={submitOrder}
              disabled={!canSubmit || unavailableCoin}
              aria-describedby={checkoutHint ? `${checkoutId}-hint` : undefined}
              className="mt-4 w-full rounded-xl bg-brand-jade py-3 text-sm font-semibold text-white transition hover:bg-brand-jadeHover disabled:cursor-not-allowed disabled:opacity-60"
            >
              {freeRegistration ? (submitting ? "Registering…" : "Register free") : !payOnline ? (submitting ? "Sending request…" : "Send invoice request") : submitting ? "Starting secure checkout…" : selectedCoin
                ? `Continue with ${selectedCoin}` : `Pay ${formatCurrency(grandTotal)} + fee`}
            </button>
            {choices.length > 0 && <label className="mt-3 block text-sm">
              Payment method
              <select value={coin} disabled={submitting} className="mt-1 w-full rounded-lg border p-2"
                onChange={event => setCoin(event.target.value)}>
                <option value="">Pay in naira</option>
                {choices.map(asset => <option key={asset} value={asset}>{coins[asset].label}</option>)}
              </select>
              {coin && <span>Continuing reserves this order for {coin} only.</span>}
            </label>}
            {payOnline && !selectedCoin && internationalCardsAvailable && (
              <p className="mt-2 text-center text-xs text-brand-textMuted">
                Pay in naira by bank transfer or an accepted foreign card. Your bank
                sets the exchange rate and may charge a conversion fee.
                The business is paid in naira after settlement and buyer-protection checks.
              </p>
            )}
            {payOnline && <p className="mt-2 text-center text-[11px] text-slate-400">
              Secure payment · you&apos;ll get a receipt on confirmation
            </p>}
          </fieldset>}
      </Drawer>
      {/* Notify-me when back in stock */}
      {notifyFor && (
        <NotifyModal
          slug={slug}
          apiBaseUrl={apiBaseUrl}
          product={notifyFor}
          onClose={() => setNotifyFor(null)}
        />
      )}
      <OptionsPicker
        product={optionsFor}
        initial={optionsFor ? itemChoices[optionsFor.id] : undefined}
        onClose={() => setOptionsFor(null)}
        onConfirm={(picked) => {
          const product = optionsFor;
          setOptionsFor(null);
          if (!product) return;
          setItemChoices((current) => ({ ...current, [product.id]: picked }));
          if (!((cart[product.id] ?? 0) > 0)) {
            add(product.id);
            if (bookable(product)) setCheckoutOpen(true);
          }
        }}
      />
    </>
  );
}

function NotifyModal({
  slug,
  apiBaseUrl,
  product,
  onClose,
}: {
  slug: string;
  apiBaseUrl: string;
  product: StoreProduct;
  onClose: () => void;
}) {
  const [phone, setPhone] = useState("");
  const [state, setState] = useState<"idle" | "saving" | "done" | "error">("idle");
  const [message, setMessage] = useState<string | null>(null);

  const submit = async () => {
    if (phone.trim().length < 6) return;
    setState("saving");
    try {
      const res = await fetch(`${apiBaseUrl}/public/store/${slug}/notify`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        body: JSON.stringify({ product_id: product.id, phone: phone.trim() }),
      });
      const data = (await res.json().catch(() => ({}))) as { message?: string };
      if (!res.ok) throw new Error(data.message || "Could not save. Please try again.");
      setMessage(data.message ?? "We'll text you when it's back.");
      setState("done");
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Something went wrong.");
      setState("error");
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-0 sm:items-center sm:p-4">
      <div className="w-full max-w-sm rounded-t-2xl bg-white p-5 sm:rounded-2xl">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-base font-bold text-slate-900">Notify me</h3>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-600" aria-label="Close">
            ✕
          </button>
        </div>
        {state === "done" ? (
          <p className="py-4 text-sm text-emerald-700">{message}</p>
        ) : (
          <>
            <p className="mb-3 text-sm text-slate-500">
              <span className="font-semibold text-slate-900">{product.name}</span> is sold out.
              Drop your number and we&apos;ll text you when it&apos;s back.
            </p>
            <input aria-label="Your phone number"
              type="tel"
              inputMode="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="Your phone (e.g. 08012345678)"
              className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm focus:border-brand-jade focus:outline-none focus:ring-2 focus:ring-brand-jade/20"
            />
            {state === "error" && message && (
              <p className="mt-2 text-xs text-rose-600">{message}</p>
            )}
            <button
              type="button"
              onClick={submit}
              disabled={phone.trim().length < 6 || state === "saving"}
              className="mt-4 w-full rounded-xl bg-brand-jade py-3 text-sm font-semibold text-white transition hover:bg-brand-jadeHover disabled:cursor-not-allowed disabled:opacity-60"
            >
              {state === "saving" ? "Saving…" : "Notify me"}
            </button>
          </>
        )}
      </div>
    </div>
  );
}
