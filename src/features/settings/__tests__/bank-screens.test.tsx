import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import { apiClient } from "@/api/client";
import { BankDetailsForm } from "../bank-details-form";

vi.mock("@/api/client", () => ({ apiClient: { get: vi.fn(), patch: vi.fn(), post: vi.fn(), delete: vi.fn() } }));
const details = {
  is_configured: true, business_name: "Example Ltd", bank_name: "Access Bank",
  account_number: "1234567890", account_name: "Example Account",
};
function setup(mode: "bank" | "business") {
  vi.clearAllMocks();
  vi.mocked(apiClient.get).mockResolvedValue({ data: details });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={client}><BankDetailsForm mode={mode} /></QueryClientProvider>);
  return userEvent.setup();
}

it("masks linked accounts and does not submit changes on edit or cancel", async () => {
  const user = setup("bank");
  expect(await screen.findByText(/•••••• 7890/)).toBeVisible();
  expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Change bank account" }));
  expect(screen.queryByLabelText(/Business Name/i)).not.toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Cancel editing" }));
  expect(apiClient.patch).not.toHaveBeenCalled();
  expect(apiClient.delete).not.toHaveBeenCalled();
});

it("updates the business name alone, without rewriting the bank or requesting a payout code", async () => {
  const user = setup("business");
  vi.mocked(apiClient.patch).mockResolvedValue({ data: { ...details, business_name: "New Ltd" } });
  await user.click(await screen.findByRole("button", { name: "Edit business name" }));
  const name = screen.getByRole("textbox", { name: "Business name" });
  await user.clear(name);
  await user.type(name, "New Ltd");
  await user.click(screen.getByRole("button", { name: "Save business name" }));
  await waitFor(() => expect(apiClient.patch).toHaveBeenCalledWith("/users/me/bank-details", { business_name: "New Ltd" }));
  expect(apiClient.post).not.toHaveBeenCalled();
});
