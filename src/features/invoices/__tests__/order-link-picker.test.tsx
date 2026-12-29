import { useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { OrderLinkPicker } from "../order-link-picker";

const { get } = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock("@/api/client", () => ({ apiClient: { get } }));

function Harness() {
  const [value, setValue] = useState<string | null>(null);
  return <><OrderLinkPicker value={value} onChange={setValue} /><output>{value ?? "none"}</output></>;
}

it("searches orders and picks one to link", async () => {
  get.mockResolvedValue({ data: [{ invoice_id: "INV-ABC", display_number: "INV-000007", customer_name: "Bola", amount: "5000", status: "paid", created_at: null }] });
  render(<QueryClientProvider client={new QueryClient()}><Harness /></QueryClientProvider>);
  fireEvent.change(screen.getByLabelText("For which order/invoice? (optional)"), { target: { value: "Bola" } });
  await waitFor(() => expect(get).toHaveBeenCalledWith("/order-costs/candidates", { params: { q: "Bola" } }));
  fireEvent.click(await screen.findByRole("button", { name: /INV-000007 · Bola/ }));
  expect(screen.getByText("INV-ABC")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Change" }));
  expect(screen.getByText("none")).toBeInTheDocument();
});
