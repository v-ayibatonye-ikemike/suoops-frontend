import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { CONSENT_KEY, firePixelEvent, metaPixelId, sanitizePixelParams, tiktokPixelId } from "../pixels";

type W = { fbq?: unknown; ttq?: unknown };

describe("marketing pixels", () => {
  const fbq = vi.fn();
  const ttq = { track: vi.fn(), page: vi.fn() };

  beforeEach(() => {
    (window as W).fbq = fbq;
    (window as W).ttq = ttq;
    window.localStorage.setItem(CONSENT_KEY, "granted");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.clearAllMocks();
    delete (window as W).fbq;
    delete (window as W).ttq;
    window.localStorage.clear();
  });

  it("is a no-op when no pixel IDs are configured", () => {
    vi.stubEnv("NEXT_PUBLIC_META_PIXEL_ID", "");
    vi.stubEnv("NEXT_PUBLIC_TIKTOK_PIXEL_ID", "");
    firePixelEvent("sign_up");
    firePixelEvent("page_view");
    expect(fbq).not.toHaveBeenCalled();
    expect(ttq.track).not.toHaveBeenCalled();
    expect(ttq.page).not.toHaveBeenCalled();
  });

  it("uses the built-in Meta pixel ID unless the env var overrides or disables it", () => {
    delete process.env.NEXT_PUBLIC_META_PIXEL_ID;
    expect(metaPixelId()).toBe("1220657440517463");
    vi.stubEnv("NEXT_PUBLIC_META_PIXEL_ID", "");
    expect(metaPixelId()).toBeNull();
  });

  it("uses the built-in TikTok pixel ID unless the env var overrides or disables it", () => {
    delete process.env.NEXT_PUBLIC_TIKTOK_PIXEL_ID;
    expect(tiktokPixelId()).toBe("DCR3K7BC77U8PGS3FNVG");
    vi.stubEnv("NEXT_PUBLIC_TIKTOK_PIXEL_ID", "OVERRIDE");
    expect(tiktokPixelId()).toBe("OVERRIDE");
    vi.stubEnv("NEXT_PUBLIC_TIKTOK_PIXEL_ID", "");
    expect(tiktokPixelId()).toBeNull();
  });

  it("is a no-op without cookie consent", () => {
    vi.stubEnv("NEXT_PUBLIC_META_PIXEL_ID", "123");
    vi.stubEnv("NEXT_PUBLIC_TIKTOK_PIXEL_ID", "ABC");
    window.localStorage.setItem(CONSENT_KEY, "denied");
    firePixelEvent("sign_up");
    expect(fbq).not.toHaveBeenCalled();
    expect(ttq.track).not.toHaveBeenCalled();
  });

  it("fires only the configured pixel with standard event names", () => {
    vi.stubEnv("NEXT_PUBLIC_META_PIXEL_ID", "123");
    vi.stubEnv("NEXT_PUBLIC_TIKTOK_PIXEL_ID", "");
    firePixelEvent("sign_up", { method: "phone" });
    expect(fbq).toHaveBeenCalledWith("track", "CompleteRegistration", { method: "phone" });
    expect(ttq.track).not.toHaveBeenCalled();
  });

  it("never forwards PII or amounts", () => {
    vi.stubEnv("NEXT_PUBLIC_META_PIXEL_ID", "123");
    vi.stubEnv("NEXT_PUBLIC_TIKTOK_PIXEL_ID", "ABC");
    firePixelEvent("first_payment_received", {
      email: "ada@example.com", phone: "+2348012345678", name: "Ada", value: 5000, niche: "fashion",
    });
    expect(fbq).toHaveBeenCalledWith("trackCustom", "FirstPaymentReceived", { niche: "fashion" });
    expect(ttq.track).toHaveBeenCalledWith("FirstPaymentReceived", { niche: "fashion" });
    expect(sanitizePixelParams({ niche: "ada@example.com", method: "08012345678" })).toEqual({});
    expect(sanitizePixelParams({ niche: "Ada Obi" })).toEqual({});
  });

  it("passes deterministic event IDs so repeats are deduplicated", () => {
    vi.stubEnv("NEXT_PUBLIC_META_PIXEL_ID", "123");
    vi.stubEnv("NEXT_PUBLIC_TIKTOK_PIXEL_ID", "ABC");
    firePixelEvent("first_payment_received", undefined, "first_payment_received-42");
    expect(fbq).toHaveBeenCalledWith("trackCustom", "FirstPaymentReceived", {}, { eventID: "first_payment_received-42" });
    expect(ttq.track).toHaveBeenCalledWith("FirstPaymentReceived", {}, { event_id: "first_payment_received-42" });
  });
});
