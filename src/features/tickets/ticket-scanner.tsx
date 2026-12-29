"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type Detected = { rawValue: string };
type Detector = { detect(source: HTMLVideoElement): Promise<Detected[]> };
type DetectorClass = {
  new (options: { formats: string[] }): Detector;
  getSupportedFormats?: () => Promise<string[]>;
};

function detectorClass(): DetectorClass | null {
  if (typeof window === "undefined") return null;
  return (window as unknown as { BarcodeDetector?: DetectorClass }).BarcodeDetector ?? null;
}

/** The same QR held in front of the camera is only submitted once within this window. */
const REPEAT_MS = 4000;

export function TicketScanner({ onCode, busy }: { onCode: (code: string) => void; busy: boolean }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const lastRef = useRef<{ code: string; at: number } | null>(null);
  const busyRef = useRef(busy);
  const onCodeRef = useRef(onCode);
  const [supported, setSupported] = useState<boolean | null>(null);
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [manual, setManual] = useState("");

  useEffect(() => {
    busyRef.current = busy;
    onCodeRef.current = onCode;
  });

  useEffect(() => {
    const Detector = detectorClass();
    if (!Detector || !navigator.mediaDevices?.getUserMedia) {
      setSupported(false);
      return;
    }
    void (Detector.getSupportedFormats?.() ?? Promise.resolve(["qr_code"]))
      .then(formats => setSupported(formats.includes("qr_code")))
      .catch(() => setSupported(false));
  }, []);

  const stop = useCallback(() => {
    streamRef.current?.getTracks().forEach(track => track.stop());
    streamRef.current = null;
    setScanning(false);
  }, []);

  useEffect(() => stop, [stop]);

  useEffect(() => {
    const Detector = detectorClass();
    if (!scanning || !Detector) return;
    const detector = new Detector({ formats: ["qr_code"] });
    let cancelled = false;
    let timer: number | undefined;
    const tick = async () => {
      const video = videoRef.current;
      if (video && video.readyState >= 2 && !busyRef.current) {
        try {
          const [hit] = await detector.detect(video);
          const now = Date.now();
          const last = lastRef.current;
          if (!cancelled && hit?.rawValue && !(last && last.code === hit.rawValue && now - last.at < REPEAT_MS)) {
            lastRef.current = { code: hit.rawValue, at: now };
            onCodeRef.current(hit.rawValue);
          }
        } catch {
          // Unreadable frames are skipped.
        }
      }
      if (!cancelled) timer = window.setTimeout(() => void tick(), 250);
    };
    void tick();
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [scanning]);

  async function start() {
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => undefined);
      }
      setScanning(true);
    } catch {
      setError("Camera unavailable. Allow camera access in your browser, or type the ticket code below.");
    }
  }

  return <section className="space-y-3 rounded-2xl bg-white p-4">
    <h2 className="text-lg font-semibold">Scan tickets</h2>
    {supported && <>
      <video ref={videoRef} muted playsInline aria-label="Camera preview"
        className={scanning ? "aspect-square w-full rounded-xl bg-black object-cover" : "hidden"} />
      <button type="button" onClick={() => scanning ? stop() : void start()}
        className="min-h-12 w-full rounded-xl bg-brand-evergreen px-4 font-semibold text-white">
        {scanning ? "Stop camera" : "Scan with camera"}
      </button>
    </>}
    {supported === false && <p className="text-sm text-slate-600">
      This browser can’t scan QR codes. Type the code shown under the buyer’s QR instead.
    </p>}
    {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    <form className="flex gap-2" onSubmit={event => {
      event.preventDefault();
      if (!manual.trim()) return;
      onCode(manual.trim());
      setManual("");
    }}>
      <label className="sr-only" htmlFor="ticket-code">Ticket code</label>
      <input id="ticket-code" value={manual} onChange={event => setManual(event.target.value)}
        placeholder="XXXX-XXXX-XXXX-XXXX-XXXX" autoComplete="off" autoCapitalize="characters" spellCheck={false}
        className="min-h-12 min-w-0 flex-1 rounded-xl border border-slate-300 px-3 font-mono uppercase" />
      <button type="submit" disabled={busy || !manual.trim()}
        className="min-h-12 rounded-xl border border-brand-evergreen px-4 font-semibold text-brand-evergreen disabled:opacity-50">
        Check in
      </button>
    </form>
  </section>;
}
