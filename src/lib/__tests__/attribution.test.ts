import { beforeEach, describe, expect, it } from "vitest";

import {
  ATTRIBUTION_TTL_MS,
  captureAttribution,
  clearStoredRef,
  nicheFromPath,
  readFirstTouchUtms,
  readStoredRef,
  signupAdIds,
  signupUtms,
  withStoredAttribution,
} from "../attribution";
import { buildTrackedHref } from "@/hooks/use-tracking-params";

const T0 = 1_700_000_000_000;
const qs = (s: string) => new URLSearchParams(s);

describe("first-touch attribution", () => {
  beforeEach(() => window.localStorage.clear());

  it("keeps the first campaign and ignores later ones", () => {
    captureAttribution(qs("utm_source=tiktok&utm_campaign=launch"), T0);
    captureAttribution(qs("utm_source=google&utm_medium=cpc"), T0 + 1000);
    expect(readFirstTouchUtms(T0 + 2000)).toEqual({ utm_source: "tiktok", utm_campaign: "launch" });
  });

  it("expires after 30 days and then accepts a new first touch", () => {
    captureAttribution(qs("utm_source=tiktok"), T0);
    const later = T0 + ATTRIBUTION_TTL_MS + 1;
    expect(readFirstTouchUtms(later)).toBeNull();
    captureAttribution(qs("utm_source=google"), later);
    expect(readFirstTouchUtms(later)).toEqual({ utm_source: "google" });
  });

  it("sends stored first-touch UTMs on signup even from a bare /register", () => {
    captureAttribution(qs("utm_source=instagram&utm_term=shoes"), T0);
    expect(signupUtms(qs(""), T0 + 5)).toEqual({ utm_source: "instagram", utm_term: "shoes" });
    window.localStorage.clear();
    expect(signupUtms(qs("utm_source=x"), T0)).toEqual({ utm_source: "x" });
  });

  it("remembers the latest code-shaped ref without counting it as a signup source", () => {
    captureAttribution(qs("ref=old1"), T0);
    captureAttribution(qs("ref=simcard&utm_source=whatsapp"), T0 + 1);
    captureAttribution(qs("ref=https://news.example.com/a"), T0 + 2);
    expect(readStoredRef(T0 + 3)).toBe("SIMCARD");
    const merged = withStoredAttribution(qs("gclid=abc"), T0 + 3);
    expect(merged.get("utm_source")).toBe("whatsapp");
    expect(merged.get("ref")).toBeNull();
    clearStoredRef();
    expect(readStoredRef(T0 + 3)).toBeNull();
  });
});

describe("niche propagation", () => {
  it("reads only valid niche landing paths", () => {
    expect(nicheFromPath("/for/fashion")).toBe("fashion");
    expect(nicheFromPath("/demo/fashion/")).toBe("fashion");
    expect(nicheFromPath("/for/not-a-niche")).toBeNull();
    expect(nicheFromPath("/pricing")).toBeNull();
  });

  it("adds the niche and keeps tracking params on register links", () => {
    expect(buildTrackedHref("/register", qs("ref=ABC&utm_source=ig&foo=bar"), "fashion"))
      .toBe("/register?utm_source=ig&ref=ABC&niche=fashion");
    expect(buildTrackedHref("/register", qs("niche=food"), "fashion")).toBe("/register?niche=food");
    expect(buildTrackedHref("/register", qs(""), "bogus")).toBe("/register");
  });
});

describe("ad click IDs for server-side signup conversions", () => {
  beforeEach(() => {
    window.localStorage.clear();
    document.cookie = "_fbp=; max-age=0";
    document.cookie = "_fbc=; max-age=0";
  });

  it("turns fbclid into fbc, keeps ttclid, and drops malformed values", () => {
    captureAttribution(qs("fbclid=IwAR1abc&ttclid=E.C.P.xyz"), T0);
    expect(signupAdIds(T0 + 1000)).toEqual({ fbc: `fb.1.${T0}.IwAR1abc`, ttclid: "E.C.P.xyz" });
    captureAttribution(qs("fbclid=%3Cscript%3E"), T0 + 2000);
    expect(signupAdIds(T0 + 3000).fbc).toBe(`fb.1.${T0}.IwAR1abc`);
    expect(signupAdIds(T0 + ATTRIBUTION_TTL_MS + 1)).toEqual({});
  });

  it("prefers the pixel cookies once the visitor has accepted", () => {
    captureAttribution(qs("fbclid=IwAR1abc"), T0);
    document.cookie = "_fbp=fb.1.123.456";
    document.cookie = "_fbc=fb.1.999.cookieclick";
    expect(signupAdIds(T0 + 1000)).toEqual({ fbp: "fb.1.123.456", fbc: "fb.1.999.cookieclick" });
  });
});
