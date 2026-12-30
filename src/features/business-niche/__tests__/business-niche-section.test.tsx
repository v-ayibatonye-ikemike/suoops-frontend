import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { apiClient } from "@/api/client";
import { featureUsageKey } from "@/features/next-steps/use-feature-usage";

import { businessNicheKey } from "../api";
import { BusinessNicheSection } from "../business-niche-section";

vi.mock("@/api/client", () => ({ apiClient: { get: vi.fn(), put: vi.fn() } }));
vi.mock("react-hot-toast", () => ({ default: { success: vi.fn() } }));
const completed = vi.fn();
vi.mock("@/features/next-steps/next-step-provider", () => ({ useNextStep: () => ({ completed }) }));

afterEach(cleanup);
beforeEach(() => vi.clearAllMocks());

function setup(usage: Record<string, unknown>) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
  client.setQueryData(businessNicheKey, {
    business_niche: "retail", business_niche_confirmed: true, business_niche_confirmed_at: null, suggested_niche: "retail", niches: [],
  });
  client.setQueryData(featureUsageKey, { business_niche: "retail", ...usage });
  render(<QueryClientProvider client={client}><BusinessNicheSection /></QueryClientProvider>);
}

const toolSwitch = (label: string) => screen.getByRole("switch", { name: `Show ${label} in my menu` });

describe("Settings business type", () => {
  it("saves the business type chosen from the dropdown", async () => {
    vi.mocked(apiClient.put).mockResolvedValue({ data: { business_niche: "auto_repair", business_niche_confirmed: true } });
    setup({});
    const select = screen.getByRole("combobox", { name: "Business type" });
    expect(select).toHaveValue("retail");
    expect(within(select).getByRole("group", { name: "Stays" })).toBeInTheDocument();
    fireEvent.change(select, { target: { value: "auto_repair" } });
    fireEvent.click(screen.getByRole("button", { name: "Save business type" }));
    await waitFor(() => expect(apiClient.put).toHaveBeenCalledWith("/users/me/niche", { niche: "auto_repair" }));
    await waitFor(() => expect(completed).toHaveBeenCalledWith("business_niche_saved", { niche: "auto_repair" }));
  });

  it("shows niche defaults, locks tools in use and saves only the owner's changes", async () => {
    vi.mocked(apiClient.put).mockResolvedValue({ data: { menu_tools: { quotes: true } } });
    setup({ has_job_cards: true, menu_tools: { board: false } });
    expect(toolSwitch("Deliveries & cash")).toHaveAttribute("aria-checked", "true");
    expect(toolSwitch("Production board")).toHaveAttribute("aria-checked", "false");
    expect(toolSwitch("Job cards")).toBeDisabled();
    expect(screen.getByText("In use")).toBeInTheDocument();

    fireEvent.click(toolSwitch("Quotes"));
    await waitFor(() => expect(apiClient.put).toHaveBeenCalledWith("/users/me/menu-tools", {
      menu_tools: { board: false, quotes: true },
    }));
  });

  it("drops the choice when a tool goes back to the niche default", async () => {
    vi.mocked(apiClient.put).mockResolvedValue({ data: { menu_tools: {} } });
    setup({ menu_tools: { deliveries: false } });
    fireEvent.click(toolSwitch("Deliveries & cash"));
    await waitFor(() => expect(apiClient.put).toHaveBeenCalledWith("/users/me/menu-tools", { menu_tools: {} }));
  });
});
