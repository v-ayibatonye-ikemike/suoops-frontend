import type { QueryClient } from "@tanstack/react-query";

export function invalidateSalesQueries(client: QueryClient) {
  for (const key of [
    "invoices", "invoice-quota", "currentUser", "cash-position", "activationState",
    "customer-insights", "inventory", "commerce-copilot-briefing",
    "inventory-advice", "purchase-orders", "expenses", "expenseStats",
    "analytics", "taxReport", "taxIdentity", "taxExpenses", "vatSummary", "business-snapshot",
    "topCustomers", "storefrontInsights", "conversionFunnel", "featureUsage",
  ]) {
    void client.invalidateQueries({ queryKey: [key] });
  }
}
