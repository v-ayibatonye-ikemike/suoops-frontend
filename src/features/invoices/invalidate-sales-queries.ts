import type { QueryClient } from "@tanstack/react-query";

export function invalidateSalesQueries(client: QueryClient) {
  for (const key of [
    "invoices", "invoice-quota", "currentUser", "cash-position", "activationState",
    "customer-insights", "inventory", "commerce-copilot-briefing",
  ]) {
    void client.invalidateQueries({ queryKey: [key] });
  }
}
