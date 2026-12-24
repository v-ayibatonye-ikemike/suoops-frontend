"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { getShareResults } from "@/api/analytics";
import {
  METRICS, availableKeys, buildCaption, buildSlides, formatValue, headline, note, storeLabel,
  type MetricKey, type Period, type Slide,
} from "./content";
import { SIZES, drawSlide, type Brand, type Fonts, type SizeKey } from "./render";
import { zip } from "./zip";

const PERIODS: { value: Period; label: string }[] = [
  { value: "week", label: "Week" }, { value: "month", label: "Month" },
  { value: "half", label: "Half-year" }, { value: "year", label: "Year" },
];
const SIZE_KEYS = Object.keys(SIZES) as SizeKey[];
const slug = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

const lagosYear = () => Number(new Intl.DateTimeFormat("en-GB", { year: "numeric", timeZone: "Africa/Lagos" }).format(new Date()));

type Draw = { period: Period; fonts: Fonts; note: string; brand: Brand; watermark?: string };

function SlideCanvas({ slide, size, page, draw, ready }: {
  slide: Slide; size: SizeKey; page: [number, number]; draw: Draw; ready: boolean;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = ref.current?.getContext("2d");
    if (ctx && ready) drawSlide(ctx, slide, size, draw.period, draw.fonts, { ...draw, page });
  }, [slide, size, page, draw, ready]);
  const { width, height } = SIZES[size];
  return <canvas ref={ref} width={width} height={height} role="img"
    aria-label={`Slide ${page[0] + 1} of ${page[1]}: ${slide.headline}`}
    className="h-auto w-full rounded-xl shadow-md" />;
}

async function renderPng(slide: Slide, size: SizeKey, page: [number, number], draw: Draw) {
  const canvas = document.createElement("canvas");
  canvas.width = SIZES[size].width;
  canvas.height = SIZES[size].height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas is not available in this browser.");
  drawSlide(ctx, slide, size, draw.period, draw.fonts, { ...draw, page });
  const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, "image/png"));
  if (!blob) throw new Error("Couldn't create the image.");
  return blob;
}

function save(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Read-only: numbers and wording come from SuoOps records; businesses only choose what to show. */
export function ShareResults({ fonts, year }: { fonts: Fonts; year?: number }) {
  const [period, setPeriod] = useState<Period>(year ? "year" : "month");
  // A link to a year keeps working after New Year: it is "so far" until the year ends.
  const [complete, setComplete] = useState(() => !year || year < lagosYear());
  const [hidden, setHidden] = useState<MetricKey[]>([]);
  const [size, setSize] = useState<SizeKey>("square");
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [failure, setFailure] = useState("");

  useEffect(() => {
    let live = true;
    const families = [`700 64px ${fonts.heading}`, `500 32px ${fonts.body}`, `600 32px ${fonts.body}`];
    Promise.all(families.map(f => document.fonts?.load(f, "₦0123 SuoOps"))).catch(() => undefined)
      .finally(() => { if (live) setReady(true); });
    return () => { live = false; };
  }, [fonts]);

  const { data, isLoading, error } = useQuery({
    queryKey: ["share-results", period, complete],
    queryFn: () => getShareResults(period, complete ? "last" : "current"),
    staleTime: 60_000,
  });

  // The logo arrives inline (a data URL), so drawing it never blocks image export.
  const [logo, setLogo] = useState<{ src: string; image: HTMLImageElement | null } | null>(null);
  useEffect(() => {
    const src = data?.logo;
    if (!src) return;
    let live = true;
    const image = new Image();
    image.onload = () => { if (live) setLogo({ src, image }); };
    image.onerror = () => { if (live) setLogo({ src, image: null }); };
    image.src = src;
    return () => { live = false; };
  }, [data?.logo]);
  const logoReady = !data?.logo || logo?.src === data.logo;
  const logoImage = data?.logo && logo?.src === data.logo ? logo.image : null;

  const shown = useMemo(() => (data ? availableKeys(data).filter(k => !hidden.includes(k)) : []), [data, hidden]);
  const slides = useMemo(() => (data ? buildSlides(data, shown) : []), [data, shown]);
  const draw = useMemo<Draw | null>(() => data ? {
    period: data.period, fonts, note: note(data),
    brand: { name: data.business_name, url: storeLabel(data), logo: logoImage, color: data.brand_color },
    watermark: data.period === "year" ? data.title : undefined,
  } : null, [data, fonts, logoImage]);
  const pages = useMemo(() => slides.map((_, i) => [i, slides.length] as [number, number]), [slides]);
  const caption = data ? buildCaption(data, slides) : "";

  const files = useCallback(async (sizes: SizeKey[]) => {
    if (!data || !draw) return [];
    const base = `${slug(data.business_name) || "results"}-${slug(data.title)}`;
    const out: File[] = [];
    for (const s of sizes) {
      for (const [i, slide] of slides.entries()) {
        const blob = await renderPng(slide, s, pages[i], draw);
        out.push(new File([blob], `${base}-${s}${slides.length > 1 ? `-${i + 1}` : ""}.png`, { type: "image/png" }));
      }
    }
    return out;
  }, [data, draw, slides, pages]);

  const run = async (task: () => Promise<void>) => {
    setBusy(true);
    setFailure("");
    try { await task(); } catch (err) {
      if (!(err instanceof DOMException && err.name === "AbortError")) {
        setFailure(err instanceof Error ? err.message : "Couldn't create the images.");
      }
    } finally { setBusy(false); }
  };

  const download = (sizes: SizeKey[]) => run(async () => {
    const list = await files(sizes);
    if (list.length === 1) return save(list[0], list[0].name);
    const entries = await Promise.all(list.map(async f => ({ name: f.name, data: new Uint8Array(await f.arrayBuffer()) })));
    save(zip(entries), `${slug(data?.business_name ?? "") || "results"}-${slug(data?.title ?? "")}.zip`);
  });

  const canShare = typeof navigator !== "undefined" && typeof navigator.canShare === "function";
  const share = () => run(async () => {
    const list = await files([size]);
    if (!navigator.canShare({ files: list })) throw new Error("Your browser can't share images. Download them instead.");
    await navigator.share({ files: list, text: caption });
  });

  const copyCaption = async () => {
    await navigator.clipboard.writeText(caption);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const toggle = (key: MetricKey) => setHidden(h => h.includes(key) ? h.filter(k => k !== key) : [...h, key]);

  return <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 text-brand-text sm:px-6 lg:py-10">
    <header>
      <h1 className="text-2xl font-bold sm:text-3xl">Share your results</h1>
      <p className="mt-1 text-sm text-brand-textMuted">
        Images of your results in your brand, with your logo and colours, for WhatsApp Status, Instagram and more.
        Add or change your logo in <Link href="/dashboard/settings#logo" className="font-semibold text-brand-jadeText underline">Settings</Link>.
        The numbers come straight from
        your SuoOps records and can&apos;t be edited, so customers can trust them. Your expenses and profit are never shown.
      </p>
    </header>

    <div className="flex flex-wrap items-center gap-3">
      <div role="radiogroup" aria-label="Period" className="flex rounded-xl border border-brand-border bg-white p-1">
        {PERIODS.map(p => <button key={p.value} type="button" role="radio" aria-checked={period === p.value}
          onClick={() => setPeriod(p.value)}
          className={`min-h-10 rounded-lg px-3 text-sm font-semibold ${period === p.value ? "bg-brand-evergreen text-white" : "text-brand-textMuted"}`}>
          {p.label}
        </button>)}
      </div>
      <label className="flex min-h-10 items-center gap-2 text-sm">
        <input type="checkbox" checked={!complete} onChange={e => setComplete(!e.target.checked)} />
        This period so far
      </label>
      {data && <span className="text-sm text-brand-textMuted">{data.title} · {data.dates}</span>}
    </div>

    {isLoading && <p className="text-sm text-brand-textMuted">Loading your results…</p>}
    {error && <p role="alert" className="rounded-2xl bg-rose-50 p-4 text-sm text-rose-900">Couldn&apos;t load your results. Try again.</p>}
    {failure && <p role="alert" className="text-sm text-rose-800">{failure}</p>}

    {data && draw && <div className="grid gap-6 lg:grid-cols-[minmax(0,22rem)_1fr]">
      <div className="space-y-5">
        <fieldset className="space-y-2">
          <legend className="text-sm font-semibold">Show on the image</legend>
          {METRICS.map(m => {
            const value = data.metrics[m.key] ?? 0;
            return <label key={m.key} className={`flex min-h-11 items-center justify-between gap-2 rounded-xl border px-3 text-sm ${value ? "border-brand-border bg-white" : "border-brand-border/50 text-brand-textMuted"}`}>
              <span className="flex items-center gap-2">
                <input type="checkbox" disabled={!value} checked={!!value && !hidden.includes(m.key)} onChange={() => toggle(m.key)} />
                {m.label}
              </span>
              <strong>{value ? formatValue(m.key, value) : "None yet"}</strong>
            </label>;
          })}
        </fieldset>
        <div className="space-y-1 text-sm">
          <p className="font-semibold">Caption</p>
          <pre className="whitespace-pre-wrap rounded-xl border border-brand-border bg-brand-background p-3 font-sans text-xs">{caption || headline(data)}</pre>
          <button type="button" onClick={copyCaption} disabled={!slides.length}
            className="min-h-11 w-full rounded-xl border border-brand-evergreen font-semibold text-brand-evergreen disabled:opacity-50">
            {copied ? "Caption copied" : "Copy caption"}
          </button>
        </div>
      </div>

      <div className="space-y-4">
        <div role="radiogroup" aria-label="Image size" className="flex flex-wrap rounded-xl border border-brand-border bg-white p-1">
          {SIZE_KEYS.map(s => <button key={s} type="button" role="radio" aria-checked={size === s} onClick={() => setSize(s)}
            className={`min-h-10 rounded-lg px-3 text-sm font-semibold ${size === s ? "bg-brand-evergreen text-white" : "text-brand-textMuted"}`}>
            {SIZES[s].label}
          </button>)}
        </div>
        {slides.length === 0
          ? <p className="rounded-2xl border border-dashed border-brand-border p-6 text-sm text-brand-textMuted">
            No results for this period yet. Pick another period, or come back after your next sale.
          </p>
          : <>
            <p className="text-sm text-brand-textMuted">
              {slides.length === 1 ? "Single image." : `Carousel of ${slides.length} slides. Post them in this order.`}
            </p>
            <div className={`grid gap-4 ${size === "story" ? "grid-cols-2 xl:grid-cols-3" : size === "wide" ? "grid-cols-1 xl:grid-cols-2" : "grid-cols-1 sm:grid-cols-2"}`}>
              {slides.map((slide, i) => <SlideCanvas key={`${size}-${i}`} slide={slide} size={size} page={pages[i]} draw={draw} ready={ready && logoReady} />)}
            </div>
            <div className="flex flex-wrap gap-2">
              {canShare && <button type="button" disabled={busy || !ready || !logoReady} onClick={share}
                className="min-h-11 rounded-xl bg-brand-evergreen px-4 text-sm font-semibold text-white disabled:opacity-50">
                Share
              </button>}
              <button type="button" disabled={busy || !ready || !logoReady} onClick={() => download([size])}
                className={`min-h-11 rounded-xl px-4 text-sm font-semibold disabled:opacity-50 ${canShare ? "border border-brand-evergreen text-brand-evergreen" : "bg-brand-evergreen text-white"}`}>
                {busy ? "Preparing…" : slides.length === 1 ? "Download image" : "Download slides (ZIP)"}
              </button>
              <button type="button" disabled={busy || !ready || !logoReady} onClick={() => download(SIZE_KEYS)}
                className="min-h-11 rounded-xl border border-brand-evergreen px-4 text-sm font-semibold text-brand-evergreen disabled:opacity-50">
                All sizes (ZIP)
              </button>
            </div>
          </>}
      </div>
    </div>}
  </div>;
}
