import { afterEach, describe, expect, it, vi } from "vitest";

import { apiClient } from "@/api/client";

import { completeOnboarding, readLocalOnboardingComplete, resolveOnboarding } from "../onboarding-state";

describe("resolveOnboarding", () => {
  it("treats the server timestamp as the source of truth on a new device", () => {
    expect(resolveOnboarding("2025-01-01T00:00:00Z", false))
      .toEqual({ complete: true, needsServerBackfill: false, needsLocalCache: true });
  });

  it("backfills the server when only this device knows", () => {
    expect(resolveOnboarding(null, true))
      .toEqual({ complete: true, needsServerBackfill: true, needsLocalCache: false });
  });

  it("falls back to localStorage when the API lacks the field", () => {
    expect(resolveOnboarding(undefined, true).complete).toBe(true);
    expect(resolveOnboarding(undefined, true).needsServerBackfill).toBe(false);
    expect(resolveOnboarding(undefined, false).complete).toBe(false);
    expect(resolveOnboarding(null, false).complete).toBe(false);
  });
});

describe("completeOnboarding", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    window.localStorage.clear();
  });

  it("posts to the server and caches locally", async () => {
    const post = vi.spyOn(apiClient, "post").mockResolvedValue({ data: { onboarding_completed_at: "2025-02-02T00:00:00Z" } });
    await expect(completeOnboarding(7)).resolves.toBe("2025-02-02T00:00:00Z");
    expect(post).toHaveBeenCalledWith("/users/me/onboarding/complete");
    expect(readLocalOnboardingComplete(7)).toBe(true);
    expect(readLocalOnboardingComplete(8)).toBe(false);
  });

  it("still completes locally when the endpoint is missing", async () => {
    vi.spyOn(apiClient, "post").mockRejectedValue(Object.assign(new Error("Not found"), { response: { status: 404 } }));
    await expect(completeOnboarding(9)).resolves.toBeNull();
    expect(readLocalOnboardingComplete(9)).toBe(true);
  });
});
