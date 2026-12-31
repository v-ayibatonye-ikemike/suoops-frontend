"use client";

import { useState } from "react";
import { Share2 } from "lucide-react";
import { copyText } from "@/lib/download";
import { markStoreLinkShared } from "@/features/dashboard/store-link-shared";

export function ShareStore({ url, title }: { url: string; title: string }) {
  const [status, setStatus] = useState("");
  async function share() {
    setStatus("");
    try {
      if (navigator.share) {
        await navigator.share({ title, url });
        markStoreLinkShared("share");
        return;
      }
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") return;
      setStatus("Sharing failed. Trying clipboard…");
    }
    const copied = await copyText(url);
    if (copied) markStoreLinkShared("copy");
    setStatus(copied ? "Link copied" : `Copy this link: ${url}`);
  }
  return <div className="flex flex-wrap items-center gap-x-4 text-sm font-semibold">
    <button type="button" onClick={share} className="inline-flex min-h-11 items-center gap-2">
      <Share2 className="h-4 w-4" aria-hidden /> Share store
    </button>
    <a href={`https://wa.me/?text=${encodeURIComponent(`${title} ${url}`)}`} target="_blank" rel="noopener noreferrer"
      onClick={() => markStoreLinkShared("whatsapp")}
      className="inline-flex min-h-11 items-center underline">Share on WhatsApp</a>
    {status && <span className="basis-full font-normal" role="status">{status}</span>}
  </div>;
}
