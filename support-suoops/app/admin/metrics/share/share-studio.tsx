"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useAdminAuth } from "../../auth-context";
import {
  CLOSING, METRICS, availableKeys, buildCaption, buildSlides, defaultHeadline, formatValue, isLow, pickHero,
  type MetricKey, type Period, type ShareData, type Slide,
} from "./content";
import { SIZES, drawSlide, type Fonts, type SizeKey } from "./render";
import { zip } from "./zip";

const API = process.env.NEXT_PUBLIC_API_URL || "https://api.suoops.com";
const PERIODS: { value: Period; label: string }[] = [
  { value: "week", label: "Week" }, { value: "month", label: "Month" },
  { value: "half", label: "Half-year" }, { value: "year", label: "Year" },
];
const SIZE_KEYS = Object.keys(SIZES) as SizeKey[];

const slug = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

function SlideCanvas({ slide, size, period, fonts, note, page, watermark, ready }: {
  slide: Slide; size: SizeKey; period: Period; fonts: Fonts; note: string; page: [number, number];
  watermark?: string; ready: boolean;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = ref.current?.getContext("2d");
    if (ctx && ready) drawSlide(ctx, slide, size, period, fonts, { note, page, watermark });
  }, [slide, size, period, fonts, note, page, watermark, ready]);
  const { width, height } = SIZES[size];
  return <canvas ref={ref} width={width} height={height} role="img"
    aria-label={`Slide ${page[0] + 1} of ${page[1]}: ${slide.headline}`}
    className="h-auto w-full rounded-xl shadow-md" />;
}

async function renderPng(
  slide: Slide, size: SizeKey, period: Period, fonts: Fonts, note: string, page: [number, number], watermark?: string,
) {
  const canvas = document.createElement("canvas");
  canvas.width = SIZES[size].width;
  canvas.height = SIZES[size].height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas is not available in this browser.");
  drawSlide(ctx, slide, size, period, fonts, { note, page, watermark });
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

export function ShareStudio({ fonts }: { fonts: Fonts }) {
  const { token, authFetch } = useAdminAuth();
  const [period, setPeriod] = useState<Period>("month");
  const [complete, setComplete] = useState(true);
  const [data, setData] = useState<ShareData | null>(null);
  const [error, setError] = useState("");
  const [keys, setKeys] = useState<MetricKey[]>([]);
  const [hero, setHero] = useState<MetricKey | null>(null);
  const [headline, setHeadline] = useState("");
  const [closing, setClosing] = useState(CLOSING);
  const [size, setSize] = useState<SizeKey>("square");
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let live = true;
    const families = [`700 64px ${fonts.heading}`, `500 32px ${fonts.body}`, `600 32px ${fonts.body}`];
    Promise.all(families.map(f => document.fonts?.load(f, "₦0123 SuoOps"))).catch(() => undefined)
      .finally(() => { if (live) setReady(true); });
    return () => { live = false; };
  }, [fonts]);

  useEffect(() => {
    if (!token) return;
    let live = true;
    setError("");
    authFetch(`${API}/admin/metrics/share?period=${period}&which=${complete ? "last" : "current"}`)
      .then(async res => {
        if (!res.ok) throw new Error();
        const body: ShareData = await res.json();
        if (!live) return;
        const available = availableKeys(body);
        setData(body);
        setKeys(available);
        setHero(pickHero(available));
        setHeadline(defaultHeadline(body));
      })
      .catch(() => { if (live) setError("Couldn't load the numbers. Try again."); });
    return () => { live = false; };
  }, [token, authFetch, period, complete]);

  const slides = useMemo(
    () => (data ? buildSlides(data, { keys, hero, headline: headline.trim() || defaultHeadline(data), closing: closing.trim() || CLOSING }) : []),
    [data, keys, hero, headline, closing],
  );
  const note = data ? `Data from SuoOps, ${data.dates}. Test accounts excluded.` : "";
  const caption = data ? buildCaption(data, slides, headline.trim() || defaultHeadline(data), closing.trim() || CLOSING) : "";
  // The yearly closing gets a large faint year in the background.
  const watermark = data?.period === "year" ? data.title : undefined;
  const pages = useMemo(() => slides.map((_, i) => [i, slides.length] as [number, number]), [slides]);

  const download = useCallback(async (sizes: SizeKey[]) => {
    if (!data) return;
    setBusy(true);
    setError("");
    try {
      const base = `suoops-${slug(data.title)}`;
      const files: { name: string; blob: Blob }[] = [];
      for (const s of sizes) {
        for (const [i, slide] of slides.entries()) {
          const blob = await renderPng(slide, s, data.period, fonts, note, pages[i], watermark);
          files.push({ name: `${base}-${s}${slides.length > 1 ? `-${i + 1}` : ""}.png`, blob });
        }
      }
      if (files.length === 1) save(files[0].blob, files[0].name);
      else {
        const entries = await Promise.all(files.map(async f => ({ name: f.name, data: new Uint8Array(await f.blob.arrayBuffer()) })));
        save(zip(entries), `${base}${sizes.length === 1 ? `-${sizes[0]}` : ""}.zip`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't create the images.");
    } finally {
      setBusy(false);
    }
  }, [data, slides, fonts, note, pages, watermark]);

  const copyCaption = async () => {
    await navigator.clipboard.writeText(caption);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const toggle = (key: MetricKey) => setKeys(current => current.includes(key) ? current.filter(k => k !== key) : [...current, key]);

  return <div className="space-y-6">
    <div>
      <h1 className="text-2xl font-bold text-slate-900">Share metrics</h1>
      <p className="text-slate-500">Branded closing images for our social pages. SuoOps earnings are never included.</p>
    </div>

    <div className="flex flex-wrap items-center gap-3">
      <div role="radiogroup" aria-label="Period" className="flex rounded-lg border border-slate-200 bg-white p-1">
        {PERIODS.map(p => <button key={p.value} type="button" role="radio" aria-checked={period === p.value}
          onClick={() => setPeriod(p.value)}
          className={`rounded-md px-3 py-1.5 text-sm font-medium ${period === p.value ? "bg-emerald-900 text-white" : "text-slate-600"}`}>
          {p.label}
        </button>)}
      </div>
      <label className="flex items-center gap-2 text-sm text-slate-700">
        <input type="checkbox" checked={!complete} onChange={e => setComplete(!e.target.checked)} />
        Current period so far
      </label>
      {data && <span className="text-sm text-slate-500">{data.title} · {data.dates}</span>}
    </div>
    {error && <p role="alert" className="text-sm text-red-700">{error}</p>}

    {data && <div className="grid gap-6 lg:grid-cols-[minmax(0,22rem)_1fr]">
      <div className="space-y-5">
        <fieldset className="space-y-2">
          <legend className="text-sm font-semibold text-slate-900">Numbers</legend>
          {METRICS.map(m => {
            const value = data.metrics[m.key] ?? 0;
            const low = value > 0 && isLow(m.key, value);
            return <label key={m.key} className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-sm ${value ? "border-slate-200 bg-white" : "border-slate-100 text-slate-400"}`}>
              <span className="flex items-center gap-2">
                <input type="checkbox" disabled={!value} checked={keys.includes(m.key)} onChange={() => toggle(m.key)} />
                {m.label}
              </span>
              <span className="flex items-center gap-2">
                {low && <span className="rounded bg-amber-100 px-1.5 py-0.5 text-xs text-amber-800" title="This number may look small publicly">Low</span>}
                <strong>{value ? formatValue(m.key, value) : "No data"}</strong>
              </span>
            </label>;
          })}
        </fieldset>
        <label className="block text-sm">
          <span className="font-semibold text-slate-900">Hero number</span>
          <select value={hero ?? ""} onChange={e => setHero(e.target.value as MetricKey)}
            className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2">
            {METRICS.filter(m => keys.includes(m.key)).map(m => <option key={m.key} value={m.key}>{m.label}</option>)}
          </select>
        </label>
        <label className="block text-sm">
          <span className="font-semibold text-slate-900">Headline</span>
          <input value={headline} maxLength={60} onChange={e => setHeadline(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2" />
        </label>
        <label className="block text-sm">
          <span className="font-semibold text-slate-900">Closing line</span>
          <textarea value={closing} maxLength={120} rows={2} onChange={e => setClosing(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2" />
        </label>
        <label className="block text-sm">
          <span className="font-semibold text-slate-900">Caption</span>
          <textarea readOnly value={caption} rows={9} className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs" />
        </label>
        <button type="button" onClick={copyCaption} disabled={!slides.length}
          className="w-full rounded-lg border border-emerald-900 px-4 py-2 text-sm font-semibold text-emerald-900 disabled:opacity-50">
          {copied ? "Caption copied" : "Copy caption"}
        </button>
      </div>

      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <div role="radiogroup" aria-label="Image size" className="flex flex-wrap rounded-lg border border-slate-200 bg-white p-1">
            {SIZE_KEYS.map(s => <button key={s} type="button" role="radio" aria-checked={size === s} onClick={() => setSize(s)}
              className={`rounded-md px-3 py-1.5 text-sm font-medium ${size === s ? "bg-emerald-900 text-white" : "text-slate-600"}`}>
              {SIZES[s].label}
            </button>)}
          </div>
        </div>
        {slides.length === 0
          ? <p className="rounded-lg border border-dashed border-slate-300 p-6 text-sm text-slate-500">Turn on at least one number to see the images.</p>
          : <>
            <p className="text-sm text-slate-500">
              {slides.length === 1 ? "Single image." : `Carousel of ${slides.length} slides. Post them in this order.`}
            </p>
            <div className={`grid gap-4 ${size === "story" ? "grid-cols-2 xl:grid-cols-3" : size === "wide" ? "grid-cols-1 xl:grid-cols-2" : "grid-cols-1 sm:grid-cols-2"}`}>
              {slides.map((slide, i) => <SlideCanvas key={`${size}-${i}`} slide={slide} size={size} period={data.period}
                fonts={fonts} note={note} page={pages[i]} watermark={watermark} ready={ready} />)}
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" disabled={busy || !ready} onClick={() => download([size])}
                className="rounded-lg bg-emerald-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
                {busy ? "Preparing…" : slides.length === 1 ? "Download PNG" : "Download slides (ZIP)"}
              </button>
              <button type="button" disabled={busy || !ready} onClick={() => download(SIZE_KEYS)}
                className="rounded-lg border border-emerald-900 px-4 py-2 text-sm font-semibold text-emerald-900 disabled:opacity-50">
                Download all sizes (ZIP)
              </button>
            </div>
          </>}
      </div>
    </div>}
  </div>;
}
