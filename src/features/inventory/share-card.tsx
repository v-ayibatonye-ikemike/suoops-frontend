"use client";

import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/api/client";

type Layout = "story" | "square";
const LAYOUTS: { value: Layout; label: string; hint: string }[] = [
  { value: "story", label: "Status / TikTok", hint: "Tall card for WhatsApp Status, Instagram Stories and TikTok" },
  { value: "square", label: "Post", hint: "Square card for Instagram, Facebook and WhatsApp chats" },
];

/** A branded picture with an order QR, ready to post: one product, or the whole store when no productId is given. */
export function ShareCard({ productId, productName }: { productId?: number; productName: string }) {
  const endpoint = productId === undefined ? "/inventory/storefront/share-card" : `/inventory/products/${productId}/share-card`;
  const store = productId === undefined;
  const [layout, setLayout] = useState<Layout>("story");
  const [shareError, setShareError] = useState<string | null>(null);
  const card = useQuery({
    queryKey: ["share-card", productId ?? "store", layout],
    queryFn: async () => (await apiClient.get<Blob>(endpoint, {
      params: { layout }, responseType: "blob",
    })).data,
    retry: false,
    staleTime: 5 * 60 * 1000,
  });
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!card.data) return;
    const next = URL.createObjectURL(card.data);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [card.data]);
  const fileName = `${productName.replace(/[^\w-]+/g, "-").toLowerCase() || (store ? "store" : "product")}-${layout}.png`;
  const share = async () => {
    setShareError(null);
    if (!card.data) return;
    const file = new File([card.data], fileName, { type: "image/png" });
    if (!navigator.canShare?.({ files: [file] })) {
      setShareError("Sharing isn't available on this device. Download the card, then post it.");
      return;
    }
    try {
      await navigator.share({ files: [file], title: productName });
    } catch (error) {
      if ((error as Error).name !== "AbortError") setShareError("Couldn't open sharing. Download the card instead.");
    }
  };
  return <section aria-labelledby="share-card-title" className="mt-6 border-t pt-4 text-left text-sm">
    <h3 id="share-card-title" className="font-semibold text-gray-900 dark:text-white">{store ? "Your business card" : "Share a picture card"}</h3>
    <p className="mt-1 text-gray-500">{store
      ? "Your logo, what you sell, your hours and a code that opens your store. Post it on WhatsApp Status or print it."
      : "Post it so buyers can scan the code and order. Each order you invoice is recorded for you."}</p>
    <div role="radiogroup" aria-label="Card size" className="mt-3 flex gap-2">
      {LAYOUTS.map(option => <button key={option.value} type="button" role="radio" aria-checked={layout === option.value}
        title={option.hint} onClick={() => setLayout(option.value)}
        className={`min-h-11 rounded-lg border px-3 font-medium ${layout === option.value ? "border-brand-jade bg-brand-jade/10" : "border-gray-300"}`}>
        {option.label}
      </button>)}
    </div>
    {card.isLoading && <div role="status" aria-label="Preparing card" className="mt-3 h-64 animate-pulse rounded-xl bg-gray-100" />}
    {card.isError && <p role="alert" className="mt-3 text-amber-700">
      {(card.error as { response?: { status?: number } })?.response?.status === 400
        ? (store ? "Turn on your storefront to make your business card." : "Turn on your storefront and add a selling price to make a card.")
        : "Couldn't make the card. Try again."}
    </p>}
    {url && <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={url} alt={store ? `${productName} business card` : `${productName} share card`} className="mx-auto mt-3 max-h-80 rounded-lg border" />
      <div className="mt-3 flex flex-wrap justify-center gap-2">
        <a href={url} download={fileName} className="inline-flex min-h-11 items-center rounded-lg bg-brand-jade px-3 font-semibold text-white">Download</a>
        <button type="button" onClick={() => void share()} className="min-h-11 rounded-lg border border-gray-300 px-3 font-medium">Share</button>
      </div>
      {shareError && <p role="alert" className="mt-2 text-center text-amber-700">{shareError}</p>}
    </>}
  </section>;
}
