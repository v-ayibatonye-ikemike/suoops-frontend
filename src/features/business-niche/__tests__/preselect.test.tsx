import { render, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";

const search = vi.hoisted(() => ({ value: "" }));
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(search.value),
}));
const api = vi.hoisted(() => ({
  getBusinessNiche: vi.fn(),
  setBusinessNiche: vi.fn(),
}));
vi.mock("../api", () => ({ businessNicheKey: ["businessNiche"], ...api }));

import { NichePreselectCapture } from "../niche-preselect-capture";
import { PreselectedNicheApplier } from "../preselected-niche-applier";
import {
  PRESELECTED_NICHE_KEY,
  clearPreselectedNiche,
  readPreselectedNiche,
  savePreselectedNiche,
} from "../preselect";

function withClient(ui: React.ReactNode) {
  return <QueryClientProvider client={new QueryClient()}>{ui}</QueryClientProvider>;
}

describe("niche preselect", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });

  it("saves only valid niche keys", () => {
    expect(savePreselectedNiche("not-a-niche")).toBe(false);
    expect(savePreselectedNiche(undefined)).toBe(false);
    expect(localStorage.getItem(PRESELECTED_NICHE_KEY)).toBeNull();
    expect(savePreselectedNiche("fashion")).toBe(true);
    expect(readPreselectedNiche()).toBe("fashion");
    clearPreselectedNiche();
    expect(readPreselectedNiche()).toBeNull();
  });

  it("ignores a tampered stored value", () => {
    localStorage.setItem(PRESELECTED_NICHE_KEY, "<script>");
    expect(readPreselectedNiche()).toBeNull();
  });

  it("captures ?niche= on the register page", async () => {
    search.value = "ref=ABC&niche=hotel";
    render(<NichePreselectCapture />);
    await waitFor(() => expect(readPreselectedNiche()).toBe("hotel"));
  });

  it("applies the niche after sign in, then clears it", async () => {
    savePreselectedNiche("beauty");
    api.getBusinessNiche.mockResolvedValue({ business_niche: null, business_niche_confirmed: false });
    api.setBusinessNiche.mockResolvedValue({ business_niche: "beauty", business_niche_confirmed: true });
    render(withClient(<PreselectedNicheApplier />));
    await waitFor(() => expect(api.setBusinessNiche).toHaveBeenCalledWith("beauty"));
    await waitFor(() => expect(readPreselectedNiche()).toBeNull());
  });

  it("does not overwrite a niche the user already confirmed", async () => {
    savePreselectedNiche("beauty");
    api.getBusinessNiche.mockResolvedValue({ business_niche: "food", business_niche_confirmed: true });
    render(withClient(<PreselectedNicheApplier />));
    await waitFor(() => expect(readPreselectedNiche()).toBeNull());
    expect(api.setBusinessNiche).not.toHaveBeenCalled();
  });
});
