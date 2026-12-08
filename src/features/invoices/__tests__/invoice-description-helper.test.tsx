import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { InvoiceDescriptionHelper } from "../invoice-description-helper";
import type { InterpretedInvoice } from "../invoice-interpretation";

const { interpret } = vi.hoisted(() => ({ interpret: vi.fn() }));
vi.mock("../invoice-interpretation", () => ({ interpretInvoice: interpret }));

const resolved: InterpretedInvoice = {
  draft: {
    customer_name: "Ada",
    customer_phone: null,
    customer_email: null,
    currency: "NGN",
    due_date: null,
    lines: [{ description: "Shirts", quantity: 4, unit_price: "1500.25", line_total: "6001.00" }],
    total: "6001.00",
  },
  ambiguities: [],
  missing_fields: [],
  guidance: ["Review every field. Nothing has been saved or sent."],
};

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((res, rej) => { resolve = res; reject = rej; });
  return { promise, resolve, reject };
}

function describeInvoice(text = "Invoice Ada, 6001 shirts4") {
  fireEvent.change(screen.getByRole("textbox", { name: "Invoice description" }), { target: { value: text } });
  fireEvent.click(screen.getByRole("button", { name: "Prepare draft" }));
}

describe("Invoice description helper", () => {
  beforeEach(() => { interpret.mockReset(); });

  it("shows loading, previews exact prices and only applies on an explicit non-submit action", async () => {
    const pending = deferred<InterpretedInvoice>();
    interpret.mockReturnValue(pending.promise);
    const onApply = vi.fn();
    const submit = vi.fn((event) => event.preventDefault());
    render(<form onSubmit={submit}><InvoiceDescriptionHelper currency="NGN" onApply={onApply} /></form>);
    expect(screen.getByRole("button", { name: "Prepare draft" })).toBeDisabled();
    describeInvoice();
    expect(screen.getByRole("status")).toHaveTextContent("Nothing is being created");
    expect(screen.getByRole("button", { name: "Interpreting…" })).toBeDisabled();
    expect(interpret).toHaveBeenCalledWith("Invoice Ada, 6001 shirts4", "NGN", {});
    await act(async () => pending.resolve(resolved));
    expect(screen.getByText("Draft total: NGN 6001.00")).toBeVisible();
    expect(onApply).not.toHaveBeenCalled();
    expect(submit).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Use draft in empty fields" }));
    expect(onApply).toHaveBeenCalledExactlyOnceWith(resolved.draft);
    expect(submit).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Use draft in empty fields" })).toBeDisabled();
    expect(screen.getByRole("status")).toHaveTextContent("Existing customer details");
  });

  it("shows actionable API errors and permits retry or manual entry", async () => {
    interpret.mockRejectedValueOnce({ response: { data: { detail: "That total cannot be split evenly." } } });
    const onApply = vi.fn();
    render(<InvoiceDescriptionHelper currency="NGN" onApply={onApply} />);
    describeInvoice();
    expect(await screen.findByRole("alert")).toHaveTextContent("That total cannot be split evenly.");
    expect(onApply).not.toHaveBeenCalled();
    interpret.mockResolvedValueOnce(resolved);
    fireEvent.click(screen.getByRole("button", { name: "Prepare draft" }));
    expect(await screen.findByText("Draft total: NGN 6001.00")).toBeVisible();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("offers a safe fallback for network errors", async () => {
    interpret.mockRejectedValue(new Error("network"));
    render(<InvoiceDescriptionHelper currency="NGN" onApply={vi.fn()} />);
    describeInvoice();
    expect(await screen.findByRole("alert")).toHaveTextContent("fill the form manually");
  });

  it("requires a separate explicit choice for every ambiguous line before applying", async () => {
    interpret.mockResolvedValueOnce({
      ...resolved,
      draft: { ...resolved.draft, total: null },
      ambiguities: [0, 1].map((line_index) => ({
        line_index,
        description: line_index === 0 ? "Shirts" : "Shoes",
        quantity: 4,
        stated_amount: "6001",
        options: [
          { basis: "total", unit_price: "1500.25", line_total: "6001.00", unavailable_reason: null },
          { basis: "each", unit_price: "6001", line_total: "24004", unavailable_reason: null },
        ],
      })),
    }).mockResolvedValueOnce(resolved);
    const onApply = vi.fn();
    render(<InvoiceDescriptionHelper currency="NGN" onApply={onApply} />);
    describeInvoice("Invoice Ada, 6001 shirts4; 6001 shoes4");
    const first = await screen.findByRole("group", { name: /Line 1:/ });
    const second = screen.getByRole("group", { name: /Line 2:/ });
    expect(screen.getAllByRole("radio").every((radio) => !(radio as HTMLInputElement).checked)).toBe(true);
    expect(screen.getByRole("button", { name: "Use draft in empty fields" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Resolve price choices" })).toBeDisabled();
    fireEvent.click(within(first).getByRole("radio", { name: /Line total/ }));
    expect(screen.getByRole("button", { name: "Resolve price choices" })).toBeDisabled();
    fireEvent.click(within(second).getByRole("radio", { name: /Price each/ }));
    fireEvent.click(screen.getByRole("button", { name: "Resolve price choices" }));
    await waitFor(() => expect(interpret).toHaveBeenLastCalledWith(
      "Invoice Ada, 6001 shirts4; 6001 shoes4", "NGN", { "0": "total", "1": "each" },
    ));
    expect(await screen.findByRole("button", { name: "Use draft in empty fields" })).toBeEnabled();
    expect(onApply).not.toHaveBeenCalled();
  });

  it("disables an indivisible total with accessible guidance", async () => {
    interpret.mockResolvedValue({
      ...resolved,
      ambiguities: [{
        line_index: 0, description: "Shirts", quantity: 3, stated_amount: "1000",
        options: [
          { basis: "total", unit_price: null, line_total: null, unavailable_reason: "Cannot split evenly; change quantity or choose price each." },
          { basis: "each", unit_price: "1000", line_total: "3000", unavailable_reason: null },
        ],
      }],
    });
    render(<InvoiceDescriptionHelper currency="NGN" onApply={vi.fn()} />);
    describeInvoice();
    expect(await screen.findByRole("radio", { name: /Cannot split evenly/ })).toBeDisabled();
    expect(screen.getByRole("radio", { name: /Price each/ })).toBeEnabled();
  });

  it("ignores an older response after the description is changed and a newer request completes", async () => {
    const old = deferred<InterpretedInvoice>();
    interpret.mockReturnValueOnce(old.promise).mockResolvedValueOnce({
      ...resolved, draft: { ...resolved.draft, customer_name: "New buyer" },
    });
    render(<InvoiceDescriptionHelper currency="NGN" onApply={vi.fn()} />);
    describeInvoice("Invoice Old buyer 6000 shirts");
    describeInvoice("Invoice New buyer 6000 shirts");
    expect(await screen.findByText("Customer: New buyer")).toBeVisible();
    await act(async () => old.resolve(resolved));
    expect(screen.getByText("Customer: New buyer")).toBeVisible();
    expect(screen.queryByText("Customer: Ada")).not.toBeInTheDocument();
  });

  it("invalidates old requests and price choices when the form currency changes", async () => {
    const old = deferred<InterpretedInvoice>();
    interpret.mockReturnValueOnce(old.promise);
    const onApply = vi.fn();
    const { rerender } = render(<InvoiceDescriptionHelper currency="NGN" onApply={onApply} />);
    describeInvoice();
    rerender(<InvoiceDescriptionHelper currency="USD" onApply={onApply} />);
    await act(async () => old.resolve(resolved));
    expect(screen.queryByRole("button", { name: "Use draft in empty fields" })).not.toBeInTheDocument();
    expect(screen.queryByText("Customer: Ada")).not.toBeInTheDocument();
    interpret.mockResolvedValue({ ...resolved, draft: { ...resolved.draft, currency: "USD" } });
    fireEvent.click(screen.getByRole("button", { name: "Prepare draft" }));
    await waitFor(() => expect(interpret).toHaveBeenLastCalledWith("Invoice Ada, 6001 shirts4", "USD", {}));
    expect(onApply).not.toHaveBeenCalled();
  });

  it("does not surface an old request error after newer input succeeds", async () => {
    const old = deferred<InterpretedInvoice>();
    interpret.mockReturnValueOnce(old.promise).mockResolvedValueOnce(resolved);
    render(<InvoiceDescriptionHelper currency="NGN" onApply={vi.fn()} />);
    describeInvoice("Invoice First 6000 shirts");
    describeInvoice();
    expect(await screen.findByText("Customer: Ada")).toBeVisible();
    await act(async () => old.reject(new Error("stale error")));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.getByText("Customer: Ada")).toBeVisible();
  });
});
