import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { QuickSaleForm } from "../quick-sale-form";

const state = vi.hoisted(() => ({
  mutate: vi.fn(),
  quota: { can_create: true, invoice_balance: 10 } as { can_create: boolean; invoice_balance: number; paid_this_month?: number },
  products: [{ id: 1, name: "Soap", sku: "SOAP", selling_price: 100, quantity_in_stock: 5, track_stock: true }],
  loading: false,
  productError: false,
  refetch: vi.fn(),
}));
vi.mock("../use-quick-sale", () => ({
  useCreateQuickSale: () => ({ mutateAsync: state.mutate, isPending: false }),
}));
vi.mock("../use-invoice-quota", () => ({ useInvoiceQuota: () => ({ data: state.quota, isLoading: false }) }));
vi.mock("@/features/inventory", () => ({
  useProducts: () => ({ data: { products: state.products }, isLoading: state.loading, isError: state.productError, refetch: state.refetch }),
}));
vi.mock("@/hooks/use-currency", () => ({ useCurrency: () => ({ exchangeRate: 1500 }) }));
vi.mock("../../settings/plan-selection-modal", () => ({ PlanSelectionModal: () => null }));

beforeEach(() => {
  vi.resetAllMocks();
  state.quota = { can_create: true, invoice_balance: 10 };
  state.loading = false;
  state.productError = false;
  state.products = [{ id: 1, name: "Soap", sku: "SOAP", selling_price: 100, quantity_in_stock: 5, track_stock: true }];
  state.mutate.mockResolvedValue({
    invoice_id: "INV-SAVED", amount: "200.00", status: "paid",
    receipt_pdf_url: "https://example.test/receipt.pdf",
  });
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

function chooseProduct(index = 0) {
  fireEvent.focus(screen.getAllByRole("textbox", { name: "Search products" })[index]);
  fireEvent.click(screen.getByRole("button", { name: /Soap SKU/ }));
}

function submit() {
  const form = screen.getByRole("button", { name: "Record sale as paid" }).closest("form");
  if (!form) throw new Error("Missing sale form");
  fireEvent.submit(form);
}

it("does not count the current Quick Sale toward its own fee", () => {
  state.quota.paid_this_month = 29;
  state.products[0].selling_price = 100_000;
  render(<QuickSaleForm />);
  chooseProduct();
  expect(screen.getByText(/Wallet fee: ₦100.00/)).toBeVisible();
});

it("records linked items, exact totals and customer, then exposes the saved receipt", async () => {
  render(<QuickSaleForm />);
  chooseProduct();
  fireEvent.change(screen.getByLabelText("Qty"), { target: { value: "2" } });
  fireEvent.click(screen.getByRole("button", { name: /Add a customer name/ }));
  fireEvent.change(screen.getByLabelText(/Customer name/), { target: { value: "Ada" } });
  expect(screen.getByText(/Wallet fee: ₦50.00/)).toBeVisible();
  submit();
  await waitFor(() => expect(state.mutate).toHaveBeenCalledOnce());
  expect(state.mutate.mock.calls[0][0]).toMatchObject({
    operation_id: expect.any(String), amount: 200, currency: "NGN",
    payment_method: "cash", customer_name: "Ada",
    lines: [{ product_id: 1, description: "Soap", quantity: 2, unit_price: 100 }],
  });
  expect(await screen.findByText("₦200.00 recorded and marked paid.")).toBeVisible();
  expect(screen.getByRole("link", { name: "Open saved sale" })).toHaveAttribute("href", "/dashboard/invoices/INV-SAVED");
  expect(screen.getByRole("link", { name: "View receipt" })).toHaveAttribute("href", "https://example.test/receipt.pdf");
});

it("supports multiple catalogue lines and preserves both entry modes", async () => {
  render(<QuickSaleForm />);
  chooseProduct();
  fireEvent.click(screen.getByRole("button", { name: "Add line" }));
  chooseProduct(1);
  fireEvent.change(screen.getAllByLabelText("Qty")[1], { target: { value: "3" } });
  fireEvent.click(screen.getByRole("button", { name: "Amount only" }));
  fireEvent.change(screen.getByLabelText("Amount (₦)"), { target: { value: "10.75" } });
  fireEvent.click(screen.getByRole("button", { name: "Catalogue items" }));
  expect(screen.getAllByLabelText("Qty")[1]).toHaveValue(3);
  submit();
  await waitFor(() => expect(state.mutate).toHaveBeenCalledOnce());
  expect(state.mutate.mock.calls[0][0].amount).toBe(400);
  expect(state.mutate.mock.calls[0][0].lines).toHaveLength(2);
});

it("rejects a Quick Sale below ₦100", () => {
  render(<QuickSaleForm />);
  fireEvent.click(screen.getByRole("button", { name: "Amount only" }));
  fireEvent.change(screen.getByLabelText("Amount (₦)"), { target: { value: "99.99" } });
  submit();
  expect(screen.getByText("Minimum sale amount is ₦100.")).toBeVisible();
  expect(state.mutate).not.toHaveBeenCalled();
});

it("keeps amount-only sales available without pretending to deduct stock", async () => {
  render(<QuickSaleForm />);
  fireEvent.click(screen.getByRole("button", { name: "Amount only" }));
  expect(screen.getByText(/Amount-only sales do not update stock/)).toBeVisible();
  fireEvent.change(screen.getByLabelText("Amount (₦)"), { target: { value: "112.50" } });
  submit();
  await waitFor(() => expect(state.mutate).toHaveBeenCalledOnce());
  expect(state.mutate.mock.calls[0][0]).toMatchObject({ amount: 112.5, lines: undefined });
});

it("retains the operation ID across uncertain retries even when the wallet has emptied", async () => {
  state.mutate.mockRejectedValueOnce(new Error("network interrupted"));
  const { rerender } = render(<QuickSaleForm />);
  chooseProduct();
  submit();
  expect(await screen.findByRole("alert")).toHaveTextContent(/Could not confirm whether this sale was saved/);
  const firstKey = state.mutate.mock.calls[0][0].operation_id;
  state.quota = { can_create: false, invoice_balance: 0 };
  rerender(<QuickSaleForm />);
  expect(screen.getByRole("button", { name: "Record sale as paid" })).toBeEnabled();
  submit();
  await screen.findByRole("link", { name: "Open saved sale" });
  expect(state.mutate.mock.calls[1][0].operation_id).toBe(firstKey);
  state.quota = { can_create: true, invoice_balance: 10 };
  rerender(<QuickSaleForm />);
  chooseProduct();
  submit();
  await waitFor(() => expect(state.mutate).toHaveBeenCalledTimes(3));
  expect(state.mutate.mock.calls[2][0].operation_id).not.toBe(firstKey);
});

it("blocks rapid double submission before React can disable the button", async () => {
  state.mutate.mockReturnValue(new Promise(() => {}));
  render(<QuickSaleForm />);
  chooseProduct();
  submit();
  submit();
  await waitFor(() => expect(state.mutate).toHaveBeenCalledOnce());
});

it("reports stock errors without clearing the selected items", async () => {
  state.mutate.mockRejectedValue({ response: { data: { detail: "Insufficient stock for Soap" } } });
  render(<QuickSaleForm />);
  chooseProduct();
  submit();
  expect(await screen.findByRole("alert")).toHaveTextContent("Insufficient stock for Soap");
  expect(screen.getByLabelText("Description")).toHaveValue("Soap");
  expect(screen.queryByRole("link", { name: "Open saved sale" })).not.toBeInTheDocument();
});

it("shows a real 409 conflict instead of inviting a changed sale to be retried", async () => {
  state.mutate.mockRejectedValue({
    isAxiosError: true,
    response: { status: 409, data: { error: {
      code: "INV006", message: "This sale was already saved with different details.",
    } } },
  });
  render(<QuickSaleForm />);
  chooseProduct();
  submit();
  expect(await screen.findByRole("alert")).toHaveTextContent("This sale was already saved with different details.");
  expect(screen.getByRole("link", { name: "Check saved sales" })).toHaveAttribute("href", "/dashboard/invoices");
});

it("provides a top-up route before a sale if the wallet is empty", () => {
  state.quota = { can_create: false, invoice_balance: 0 };
  render(<QuickSaleForm />);
  expect(screen.getByRole("button", { name: "Top up wallet to record sale" })).toBeDisabled();
  expect(screen.getByRole("link", { name: "Top up wallet" })).toHaveAttribute("href", "/dashboard/billing/purchase");
});

it("does not describe a pending receipt as a failed sale", async () => {
  state.mutate.mockResolvedValue({ invoice_id: "INV-SAVED", amount: "100.00", status: "paid", receipt_pdf_url: null });
  render(<QuickSaleForm />);
  chooseProduct();
  submit();
  expect(await screen.findByText(/The receipt is not ready yet/)).toBeVisible();
  expect(screen.getByRole("link", { name: "Open saved sale" })).toBeVisible();
  expect(screen.queryByRole("link", { name: "View receipt" })).not.toBeInTheDocument();
});

it.each(["no product", "fractional quantity", "fractional kobo"])("rejects %s without sending a sale", async (invalid) => {
  render(<QuickSaleForm />);
  if (invalid !== "no product") chooseProduct();
  if (invalid === "fractional quantity") fireEvent.change(screen.getByLabelText("Qty"), { target: { value: "1.5" } });
  if (invalid === "fractional kobo") fireEvent.change(screen.getByLabelText(/Unit Price/), { target: { value: "1.001" } });
  submit();
  expect(await screen.findByRole("alert")).toBeVisible();
  expect(state.mutate).not.toHaveBeenCalled();
});

it("makes catalogue loading, failure, retry and empty results explicit", () => {
  state.loading = true;
  const { rerender } = render(<QuickSaleForm />);
  fireEvent.focus(screen.getByRole("textbox", { name: "Search products" }));
  expect(screen.getByText("Loading products...")).toBeVisible();
  state.loading = false;
  state.productError = true;
  rerender(<QuickSaleForm />);
  expect(screen.getByRole("alert")).toHaveTextContent("Could not load products");
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  expect(state.refetch).toHaveBeenCalledOnce();
  state.productError = false;
  state.products = [];
  rerender(<QuickSaleForm />);
  expect(screen.getByText(/No matching products/)).toBeVisible();
});
