import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { apiClient } from "@/api/client";
import { DailyRecapPreference } from "../daily-recap-preference";

vi.mock("@/api/client", () => ({ apiClient: { get: vi.fn(), patch: vi.fn() } }));
vi.mock("react-hot-toast", () => ({ default: { success: vi.fn(), error: vi.fn() } }));

function setup() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(<QueryClientProvider client={client}><DailyRecapPreference /></QueryClientProvider>);
}

describe("evening recap preference", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(apiClient.get).mockResolvedValue({ data: { daily_recap_enabled: true, email_available: true, can_edit: true } });
  });

  it("turns the recap off and keeps the saved state", async () => {
    vi.mocked(apiClient.patch).mockResolvedValue({ data: { daily_recap_enabled: false, email_available: true, can_edit: true } });
    const user = userEvent.setup();
    setup();
    const checkbox = await screen.findByRole("checkbox", { name: "Send me the evening business recap" });
    expect(checkbox).toBeChecked();
    await user.click(checkbox);
    await waitFor(() =>
      expect(apiClient.patch).toHaveBeenCalledWith("/users/me/email-preferences", { daily_recap_enabled: false }),
    );
    await waitFor(() => expect(checkbox).not.toBeChecked());
  });

  it("does not treat a failed save as saved", async () => {
    vi.mocked(apiClient.patch).mockRejectedValue(new Error("Network error"));
    const user = userEvent.setup();
    setup();
    const checkbox = await screen.findByRole("checkbox");
    await user.click(checkbox);
    await waitFor(() => expect(checkbox).toBeEnabled());
    expect(checkbox).toBeChecked();
  });

  it("is read-only for team members", async () => {
    vi.mocked(apiClient.get).mockResolvedValue({ data: { daily_recap_enabled: true, email_available: true, can_edit: false } });
    setup();
    expect(await screen.findByRole("checkbox")).toBeDisabled();
    expect(screen.getByText("Only the business owner can change this.")).toBeInTheDocument();
  });
});
