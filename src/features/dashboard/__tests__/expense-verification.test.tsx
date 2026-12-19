import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import ExpensesPage from "../../../../app/(dashboard)/dashboard/expenses/page";

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn(), complete: vi.fn() }));
vi.mock("@/api/client", () => ({ apiClient: api }));
vi.mock("@/features/dashboard/business-workflows", () => ({ useBusinessWorkflow: () => api }));
vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams() }));
vi.mock("@/hooks/use-currency", () => ({ useCurrency: () => ({ formatWhole: String, symbol: "₦" }) }));

const draft = {
  id: 42, amount: "500000", expense_date: "2026-12-12", category: "other",
  merchant: "Store", description: "Stock", is_draft: true, verification_status: "draft",
};
const stats = { total_expenses: 0, total_revenue: 0, actual_profit: 0, expense_to_revenue_ratio: 0 };

function setup(rows: Partial<typeof draft>[]) {
  api.get.mockImplementation(async (path: string) => ({ data: path === "/expenses/" ? rows : stats }));
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  render(<QueryClientProvider client={client}><ExpensesPage /></QueryClientProvider>);
}

beforeEach(() => vi.resetAllMocks());

it.each([
  ["500000", "Save draft"],
  ["250000", "Save expense"],
])("honours the server draft decision at ₦%s without completing the workflow", async (amount, button) => {
  setup([]);
  api.post.mockResolvedValue({ data: { ...draft, amount } });
  expect(screen.getByText(/₦500,000 or more and suspected split purchases/)).toBeVisible();
  fireEvent.change(screen.getByLabelText(/Amount/), { target: { value: amount } });
  fireEvent.click(screen.getByRole("button", { name: button }));
  expect(await screen.findByRole("link", { name: /add evidence for expense/i })).toHaveAttribute("href", "/dashboard/expenses?expense_id=42");
  expect(api.complete).not.toHaveBeenCalled();
});

async function openEvidence() {
  fireEvent.click(await screen.findByRole("button", { name: "Add evidence" }));
  fireEvent.change(screen.getByLabelText("Payment reference"), { target: { value: " INVPAY-123 " } });
  fireEvent.change(screen.getByLabelText("Supplier email"), { target: { value: "seller@example.com" } });
  const file = new File(["receipt"], "receipt.webp", { type: "image/webp" });
  fireEvent.change(screen.getByLabelText(/Clear receipt/), { target: { files: [file] } });
  return file;
}

it("saves missing details before evidence, retains the upload for retry, and waits for confirmation", async () => {
  const rows = [{ ...draft, merchant: "", description: "", expense_date: "", category: "" }];
  setup(rows);
  const file = await openEvidence();
  expect(screen.getByText(/INVPAY-.*must match the seller/)).toBeVisible();
  expect(screen.getByText(/All drafts need supplier confirmation/)).toBeVisible();
  for (const [label, value] of Object.entries({
    Merchant: "Store", Description: "Stock", "Expense date": "2026-12-12", Category: "supplies",
  })) {
    fireEvent.change(screen.getByLabelText(label, { selector: "fieldset *" }), { target: { value } });
  }
  api.put.mockResolvedValue({ data: { ...draft, category: "supplies" } });
  api.post.mockRejectedValueOnce({ isAxiosError: true, response: { data: { detail: "Reference mismatch" } } });
  const form = screen.getByRole("button", { name: "Submit evidence" }).closest("form")!;
  fireEvent.submit(form);
  expect(await screen.findByRole("alert")).toHaveTextContent("Reference mismatch");
  expect(api.put).toHaveBeenCalledWith("/expenses/42", {
    merchant: "Store", description: "Stock", category: "supplies", expense_date: "2026-12-12",
  });
  expect(api.put.mock.invocationCallOrder[0]).toBeLessThan(api.post.mock.invocationCallOrder[0]);
  rows[0] = { ...draft, category: "supplies", verification_status: "evidence_submitted" };
  api.post.mockResolvedValue({ data: rows[0] });
  fireEvent.submit(form);
  expect(await screen.findByText(/Awaiting supplier confirmation/)).toBeVisible();
  expect(screen.getByText(/Draft · Not included/)).toBeVisible();
  expect(api.put).toHaveBeenCalledTimes(1);
  const [url, body] = api.post.mock.calls[1];
  expect(url).toBe("/expenses/42/evidence");
  expect(body.get("file")).toBe(file);
  expect(body.get("reference")).toBe("INVPAY-123");
  expect(body.get("supplier_email")).toBe("seller@example.com");
  expect(api.complete).not.toHaveBeenCalled();
});

it("rejects oversized proof before saving and keeps a flagged retry out of totals", async () => {
  const rows = [draft];
  setup(rows);
  const file = await openEvidence();
  const oversized = new File([], "receipt.jpg", { type: "image/jpeg" });
  Object.defineProperty(oversized, "size", { value: 11 * 1024 * 1024 });
  fireEvent.change(screen.getByLabelText(/Clear receipt/), { target: { files: [oversized] } });
  const form = screen.getByRole("button", { name: "Submit evidence" }).closest("form")!;
  fireEvent.submit(form);
  expect(await screen.findByRole("alert")).toHaveTextContent(/under 10 MB/);
  expect(api.post).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText(/Clear receipt/), { target: { files: [file] } });
  rows[0] = { ...draft, verification_status: "flagged" };
  api.post.mockResolvedValue({ data: rows[0] });
  fireEvent.submit(form);
  expect(await screen.findByText(/Flagged for review. Check/)).toBeVisible();
  expect(screen.getByText(/Draft · Not included/)).toBeVisible();
  expect(screen.getByRole("alert")).toHaveTextContent(/Still a draft/);
  expect(api.put).not.toHaveBeenCalled();
});

it("distinguishes historical flags from drafts and supplier confirmation from bank verification", async () => {
  setup([
    { ...draft, is_draft: false, verification_status: "flagged" },
    { ...draft, id: 43, is_draft: false, verification_status: "supplier_confirmed" },
    { ...draft, id: 44, is_draft: false, verification_status: "payment_verified" },
  ]);
  expect(await screen.findByText(/Flagged for review · Included/)).toBeVisible();
  expect(screen.getByText(/Supplier confirmed · Included in totals. Not bank verified/)).toBeVisible();
  expect(screen.getByText(/Payment verified · Included/)).toBeVisible();
  expect(screen.queryByText(/Draft · Not included/)).not.toBeInTheDocument();
  api.post.mockResolvedValue({ data: { ...draft, is_draft: false, verification_status: null } });
  fireEvent.change(screen.getByLabelText(/Amount/), { target: { value: "100" } });
  fireEvent.click(screen.getByRole("button", { name: "Save expense" }));
  await waitFor(() => expect(api.complete).toHaveBeenCalledWith("save-expense"));
});
