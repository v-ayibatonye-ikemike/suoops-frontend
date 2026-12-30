import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { apiClient } from "@/api/client";
import { RepeatOrders } from "../repeat-orders";

vi.mock("@/api/client", () => ({ apiClient: { get: vi.fn(), post: vi.fn(), patch: vi.fn() } }));

const base = {
  customer_phone: null, customer_email: "a@example.com", interval: "weekly", interval_label: "every week",
  source: "store", next_run_on: "2027-01-06", last_run_on: null, items: ["2 × Cake"], fulfilment_method: null,
  latest_request: null, created_at: null, fee_note: "",
};

describe("RepeatOrders", () => {
  it("shows buyer-started repeats as waiting for the first invoice, with stop only", async () => {
    vi.mocked(apiClient.get).mockResolvedValue({
      data: {
        total: 2,
        items: [
          { ...base, id: 1, customer_name: "Ada", status: "pending", status_note: "Starts when you send the first invoice." },
          { ...base, id: 2, customer_name: "Bola", status: "active", source: "seller" },
        ],
      },
    });
    render(<QueryClientProvider client={new QueryClient()}><RepeatOrders /></QueryClientProvider>);

    const pending = (await screen.findByRole("heading", { name: "Ada" })).closest("li")!;
    expect(pending).toHaveTextContent("Starts when you send the first invoice.");
    expect(pending).not.toHaveTextContent("Next order");
    expect(pending.querySelectorAll("button")).toHaveLength(1);
    const active = screen.getByRole("heading", { name: "Bola" }).closest("li")!;
    expect(active).toHaveTextContent("Next order");
    expect(active).toHaveTextContent("Pause");
  });
});
