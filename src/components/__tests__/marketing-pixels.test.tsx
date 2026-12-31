import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { CONSENT_KEY } from "@/lib/pixels";

import { tiktokSnippet } from "../marketing-pixels";

type W = { ttq?: unknown[]; TiktokAnalyticsObject?: string };

function runSnippet() {
  new Function(tiktokSnippet("TESTPIXEL"))();
  return ((window as W).ttq ?? []).map((call) => (call as unknown[])[0]);
}

describe("tiktokSnippet consent mode", () => {
  beforeEach(() => {
    document.head.appendChild(document.createElement("script"));
  });

  afterEach(() => {
    delete (window as W).ttq;
    delete (window as W).TiktokAnalyticsObject;
    window.localStorage.clear();
    document.head.innerHTML = "";
  });

  it("holds events until the visitor accepts cookies", () => {
    const calls = runSnippet();
    expect(calls).toContain("holdConsent");
    expect(calls).not.toContain("grantConsent");
    expect(calls.indexOf("holdConsent")).toBeLessThan(calls.indexOf("page"));
  });

  it("releases events when consent was already granted", () => {
    window.localStorage.setItem(CONSENT_KEY, "granted");
    const calls = runSnippet();
    expect(calls).toContain("grantConsent");
    expect(calls).not.toContain("holdConsent");
  });
});
