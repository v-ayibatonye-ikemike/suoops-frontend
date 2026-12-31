"use client";

import Script from "next/script";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";

import { captureAttribution, nicheFromPath, rememberLandingNiche } from "@/lib/attribution";
import { CONSENT_EVENT, CONSENT_KEY, firePixelEvent, hasMarketingConsent, metaPixelId, tiktokPixelId } from "@/lib/pixels";

function metaSnippet(id: string) {
  return `!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];n.disablePushState=!0;t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq.disablePushState=true;fbq('init',${JSON.stringify(id)});fbq('track','PageView');`;
}

/**
 * TikTok consent mode: the base code is always on the page (so TikTok can
 * detect it) but holds every event and cookie until the visitor accepts.
 */
export function tiktokSnippet(id: string) {
  return `!function(w,d,t){w.TiktokAnalyticsObject=t;var ttq=w[t]=w[t]||[];ttq.methods=["page","track","identify","instances","debug","on","off","once","ready","alias","group","enableCookie","disableCookie","holdConsent","revokeConsent","grantConsent"];ttq.setAndDefer=function(t,e){t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}};for(var i=0;i<ttq.methods.length;i++)ttq.setAndDefer(ttq,ttq.methods[i]);ttq.instance=function(t){for(var e=ttq._i[t]||[],n=0;n<ttq.methods.length;n++)ttq.setAndDefer(e,ttq.methods[n]);return e};ttq.load=function(e,n){var r="https://analytics.tiktok.com/i18n/pixel/events.js";ttq._i=ttq._i||{};ttq._i[e]=[];ttq._i[e]._u=r;ttq._t=ttq._t||{};ttq._t[e]=+new Date;ttq._o=ttq._o||{};ttq._o[e]=n||{};var o=d.createElement("script");o.type="text/javascript";o.async=!0;o.src=r+"?sdkid="+e+"&lib="+t;var a=d.getElementsByTagName("script")[0];a.parentNode.insertBefore(o,a)};var c=null;try{c=w.localStorage.getItem(${JSON.stringify(CONSENT_KEY)})}catch(x){}if(c==="granted"){ttq.grantConsent()}else{ttq.holdConsent()}ttq.load(${JSON.stringify(id)});ttq.page();}(window,document,'ttq');`;
}

/** Saves first-touch UTMs, ?ref= and the niche landing page for signup. */
function AttributionCaptureInner() {
  const params = useSearchParams();
  const pathname = usePathname();
  useEffect(() => {
    captureAttribution(params);
    rememberLandingNiche(nicheFromPath(pathname));
  }, [params, pathname]);
  return null;
}

export function AttributionCapture() {
  return (
    <Suspense fallback={null}>
      <AttributionCaptureInner />
    </Suspense>
  );
}

/**
 * Meta and TikTok pixels, each only when its ID is configured. Meta loads
 * after the visitor accepts cookies. TikTok's base code always loads in
 * consent mode and is released or revoked when the visitor answers the
 * banner. Route changes after the first load send a page view.
 */
export function MarketingPixels({ nonce }: { nonce?: string }) {
  const meta = metaPixelId();
  const tiktok = tiktokPixelId();
  const [consented, setConsented] = useState(false);
  const pathname = usePathname();
  const lastPath = useRef<string | null>(null);

  useEffect(() => {
    if (!meta && !tiktok) return;
    const sync = () => {
      const granted = hasMarketingConsent();
      setConsented(granted);
      const ttq = (window as unknown as { ttq?: { grantConsent?: () => void; revokeConsent?: () => void } }).ttq;
      try {
        if (granted) ttq?.grantConsent?.();
        else if (window.localStorage.getItem(CONSENT_KEY) === "denied") ttq?.revokeConsent?.();
      } catch {
        // Analytics must never break the app.
      }
    };
    sync();
    window.addEventListener(CONSENT_EVENT, sync);
    return () => window.removeEventListener(CONSENT_EVENT, sync);
  }, [meta, tiktok]);

  useEffect(() => {
    if (!consented) return;
    if (lastPath.current !== null && lastPath.current !== pathname) firePixelEvent("page_view");
    lastPath.current = pathname;
  }, [consented, pathname]);

  return (
    <>
      {consented && meta && (
        <Script id="meta-pixel" strategy="afterInteractive" nonce={nonce}
          dangerouslySetInnerHTML={{ __html: metaSnippet(meta) }} />
      )}
      {tiktok && (
        <Script id="tiktok-pixel" strategy="afterInteractive" nonce={nonce}
          dangerouslySetInnerHTML={{ __html: tiktokSnippet(tiktok) }} />
      )}
    </>
  );
}
