import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { StoreCatalog, type StoreProduct } from "../store-catalog";

vi.mock("../buyer-shopping-assistant", () => ({
  BuyerShoppingAssistant: () => <span>Shopping assistant</span>,
}));

vi.mock("../current-location-capture", () => ({
  CurrentLocationCapture: ({
    onCapture,
  }: {
    onCapture: (location: { lat: number; lng: number; accuracy: number }) => void;
  }) => (
    <button onClick={() => onCapture({ lat: 6.5, lng: 3.4, accuracy: 10 })}>
      Capture location
    </button>
  ),
}));

const product: StoreProduct = {
  id: 1,
  name: "Soap",
  description: null,
  price: 1000,
  unit: "pcs",
  image_url: null,
  in_stock: true,
};

const courier = {
  courier_id: "courier-1",
  service_code: "standard",
  name: "Test courier",
  image: null,
  amount: 500,
  currency: "NGN",
  delivery_eta: null,
  service_type: null,
};

function quote(amount = 500) {
  return new Response(
    JSON.stringify({ enabled: true, options: [{ ...courier, amount }] }),
    { status: 200 },
  );
}

function checkout() {
  render(
    <StoreCatalog
      slug="test-store"
      storeName="Test store"
      products={[product]}
      onlinePaymentsEnabled
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: "Add" }));
  fireEvent.click(screen.getByRole("button", { name: /Checkout/ }));
  fireEvent.change(screen.getByPlaceholderText("Your name"), {
    target: { value: "Buyer" },
  });
  fireEvent.change(screen.getByPlaceholderText(/Your phone/), {
    target: { value: "08012345678" },
  });
  fireEvent.change(screen.getByPlaceholderText(/Full delivery address/), {
    target: { value: "12 Test Road" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Capture location" }));
}

async function fetchQuote() {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(500);
  });
}

describe("StoreCatalog checkout quotes", () => {
  it("opens item details and adds only on explicit action, showing subtotal before delivery", () => {
    render(<StoreCatalog slug="demo" storeName="Demo" products={[product]} onlinePaymentsEnabled />);
    fireEvent.click(screen.getByRole("button", { name: "View details for Soap" }));
    const sheet = screen.getByRole("dialog", { name: "Soap" });
    expect(within(sheet).getByText("In stock")).toBeVisible();
    fireEvent.click(within(sheet).getByRole("button", { name: "Add to cart" }));
    fireEvent.click(screen.getByRole("button", { name: /subtotal.*Checkout/ }));
    expect(screen.getByText(/Delivery is not included yet/)).toBeVisible();
    expect(screen.getByRole("button", { name: /^Pay/ })).toBeDisabled();
  });

  it("never offers a cart action for sold-out products", () => {
    render(<StoreCatalog slug="demo" storeName="Demo" products={[{ ...product, in_stock: false }]} onlinePaymentsEnabled />);
    fireEvent.click(screen.getByRole("button", { name: "View details for Soap" }));
    const sheet = screen.getByRole("dialog", { name: "Soap" });
    expect(within(sheet).queryByRole("button", { name: "Add to cart" })).toBeNull();
    expect(within(sheet).getByRole("button", { name: /Notify me/ })).toBeVisible();
  });
  it("only shows the assistant for verified merchants, independently of local payments", () => {
    const props = { slug: "test", storeName: "Test", products: [product], onlinePaymentsEnabled: true };
    const { rerender } = render(<StoreCatalog {...props} />);
    expect(screen.queryByText("Shopping assistant")).toBeNull();
    rerender(<StoreCatalog {...props} merchantVerified />);
    expect(screen.getByText("Shopping assistant")).toBeVisible();
    rerender(<StoreCatalog {...props} merchantVerified={false} />);
    expect(screen.queryByText("Shopping assistant")).toBeNull();
  });

  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    window.history.replaceState({}, "", "/");
  });

  it("blocks payment during both the debounce and the quote request", async () => {
    let resolveQuote!: (response: Response) => void;
    vi.stubGlobal("fetch", vi.fn(() => new Promise<Response>((resolve) => {
      resolveQuote = resolve;
    })));
    checkout();
    expect(screen.getByRole("button", { name: /^Pay/ })).toBeDisabled();
    await fetchQuote();
    expect(screen.getByRole("button", { name: /^Pay/ })).toBeDisabled();

    await act(async () => resolveQuote(quote()));
    expect(screen.getByRole("button", { name: /^Pay/ })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: /Test courier/ }));
    expect(screen.getByRole("button", { name: /^Pay/ })).toBeEnabled();
  });

  it.each(["http", "network"])("shows %s quote failures and allows a retry", async (failure) => {
    const fetchMock = vi.fn();
    if (failure === "http") {
      fetchMock.mockResolvedValueOnce(new Response("Unavailable", { status: 503 }));
    } else {
      fetchMock.mockRejectedValueOnce(new TypeError("Failed to fetch"));
    }
    fetchMock.mockResolvedValueOnce(quote());
    vi.stubGlobal("fetch", fetchMock);
    checkout();
    await fetchQuote();

    expect(screen.getByRole("alert")).toHaveTextContent(/delivery options/i);
    expect(screen.getByRole("button", { name: /^Pay/ })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Retry delivery options" }));
    await fetchQuote();
    fireEvent.click(screen.getByRole("button", { name: /Test courier/ }));
    expect(screen.getByRole("button", { name: /^Pay/ })).toBeEnabled();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("refreshes the selected courier price when the destination changes", async () => {
    vi.stubGlobal("fetch", vi.fn()
      .mockResolvedValueOnce(quote(500))
      .mockResolvedValueOnce(quote(800)));
    checkout();
    await fetchQuote();
    fireEvent.click(screen.getByRole("button", { name: /Test courier/ }));
    expect(screen.getByText(/Paystack adds its processing fee/)).toBeVisible();
    expect(screen.getByRole("button", { name: "Pay ₦1,550 + fee" })).toBeEnabled();

    fireEvent.click(screen.getByRole("button", { name: "Capture location" }));
    await fetchQuote();
    expect(screen.getByRole("button", { name: "Pay ₦1,850 + fee" })).toBeEnabled();
  });

  it("ignores a superseded quote even if its transport does not honor abort", async () => {
    let resolveOldQuote!: (response: Response) => void;
    vi.stubGlobal("fetch", vi.fn()
      .mockImplementationOnce(() => new Promise<Response>((resolve) => {
        resolveOldQuote = resolve;
      }))
      .mockResolvedValueOnce(quote(800)));
    checkout();
    await fetchQuote();
    fireEvent.click(screen.getByRole("button", { name: "Capture location" }));
    await fetchQuote();
    fireEvent.click(screen.getByRole("button", { name: /Test courier/ }));

    await act(async () => resolveOldQuote(quote(500)));
    expect(screen.getByRole("button", { name: /Test courier/ })).toHaveTextContent("₦800");
    expect(screen.getByRole("button", { name: "Pay ₦1,850 + fee" })).toBeEnabled();
  });

  it("allows explicit self-pickup after a quote failure", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Offline")));
    checkout();
    await fetchQuote();
    fireEvent.click(screen.getByRole("button", { name: /I don.t need delivery/ }));
    expect(screen.getByRole("button", { name: "Pay ₦1,050 + fee" })).toBeEnabled();
  });

  it.each([
    { enabled: false, options: [] },
    { enabled: true, options: [] },
  ])("preserves checkout when the server offers no couriers: %j", async (data) => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(
      new Response(JSON.stringify(data), { status: 200 }),
    ));
    checkout();
    await fetchQuote();
    expect(screen.getByRole("button", { name: "Pay ₦1,050 + fee" })).toBeEnabled();
  });

  it("does not let an aborted request clear the replacement request's loading state", async () => {
    let rejectOldQuote!: (error: Error) => void;
    let resolveNewQuote!: (response: Response) => void;
    vi.stubGlobal("fetch", vi.fn()
      .mockImplementationOnce(() => new Promise<Response>((_, reject) => {
        rejectOldQuote = reject;
      }))
      .mockImplementationOnce(() => new Promise<Response>((resolve) => {
        resolveNewQuote = resolve;
      })));
    checkout();
    await fetchQuote();
    fireEvent.click(screen.getByRole("button", { name: "Capture location" }));
    await fetchQuote();
    await act(async () => rejectOldQuote(new DOMException("Aborted", "AbortError")));
    expect(screen.getByText(/Fetching courier options/)).toBeVisible();
    expect(screen.getByRole("button", { name: /^Pay/ })).toBeDisabled();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    await act(async () => resolveNewQuote(quote()));
    expect(screen.queryByText(/Fetching courier options/)).not.toBeInTheDocument();
  });

  it("blocks duplicate order submissions before React rerenders", async () => {
    let rejectOrder!: (error: Error) => void;
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(quote())
      .mockImplementation(() => new Promise<Response>((_, reject) => {
        rejectOrder = reject;
      }));
    vi.stubGlobal("fetch", fetchMock);
    checkout();
    await fetchQuote();
    fireEvent.click(screen.getByRole("button", { name: /Test courier/ }));
    const pay = screen.getByRole("button", { name: /^Pay/ });
    act(() => {
      pay.click();
      pay.click();
    });
    const orderCalls = fetchMock.mock.calls.filter(
      ([url]) => String(url).endsWith("/order"),
    );
    expect(orderCalls).toHaveLength(1);
    expect(JSON.parse(orderCalls[0][1].body)).toMatchObject({ expected_total_kobo: 155000 });
    await act(async () => rejectOrder(new Error("Order unavailable")));
    expect(screen.getByRole("button", { name: /^Pay/ })).toBeEnabled();
    expect(screen.getByText("Order unavailable")).toBeVisible();
  });

  it("opens a request from a product QR and includes only goods and packaging", async () => {
    const tracking = "https://suoops.com/track/abc123abc123abc123abc123";
    const fetchMock = vi.fn().mockResolvedValue(Response.json({ received: true, tracking_url: tracking }, { status: 201 }));
    vi.stubGlobal("fetch", fetchMock);
    window.history.replaceState({}, "", "/store/test-store?p=1");
    render(
      <StoreCatalog
        slug="test-store"
        storeName="Test store"
        products={[{ ...product, pack_price: 75 }]}
        internationalCardsAvailable
        usdtCheckoutAvailable
        onlinePaymentsEnabled={false}
      />,
    );
    const dialog = within(screen.getByRole("dialog", { name: "Invoice request" }));
    expect(dialog.getByText("Packaging")).toBeVisible();
    expect(dialog.queryByText(/Service fee|Paystack|Payment method|Capture location/)).toBeNull();
    fireEvent.click(dialog.getByRole("button", { name: "Add one Soap" }));
    fireEvent.change(dialog.getByLabelText("Your name"), { target: { value: " Buyer " } });
    const send = dialog.getByRole("button", { name: "Send invoice request" });
    expect(send).toBeDisabled();
    fireEvent.change(dialog.getByLabelText("Email address"), { target: { value: "buyer@example.com" } });
    fireEvent.click(dialog.getByRole("radio", { name: "Delivery" }));
    expect(dialog.getByText("Add your delivery address.")).toBeVisible();
    expect(send).toBeDisabled();
    fireEvent.change(dialog.getByLabelText("Delivery address"), { target: { value: " 12 Test Street, Ikeja " } });
    fireEvent.change(dialog.getByLabelText(/When do you need it/), { target: { value: "2030-06-15T14:30" } });
    vi.stubGlobal("createImageBitmap", vi.fn().mockResolvedValue({ width: 900, height: 600, close: vi.fn() }));
    vi.spyOn(HTMLCanvasElement.prototype, "getContext");
    vi.mocked(HTMLCanvasElement.prototype.getContext, { partial: true })
      .mockReturnValue({ fillRect: vi.fn(), drawImage: vi.fn() });
    vi.spyOn(HTMLCanvasElement.prototype, "toDataURL").mockReturnValue("data:image/jpeg;base64,YWJj");
    await act(async () => { fireEvent.change(dialog.getByLabelText(/Reference photo/), {
      target: { files: [new File(["abc"], "sample.jpg", { type: "image/jpeg" })] },
    }); });
    expect(dialog.getByAltText("Reference photo preview")).toBeVisible();
    vi.restoreAllMocks();
    await act(async () => { send.click(); send.click(); });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toMatch(/\/public\/store\/test-store\/requests$/);
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({
      customer_name: "Buyer", customer_email: "buyer@example.com", customer_phone: null,
      fulfilment_method: "delivery", delivery_address: "12 Test Street, Ikeja",
      needed_by: new Date("2030-06-15T14:30").toISOString(),
      reference_photo: "YWJj",
      expected_total_kobo: 207500, items: [{ product_id: 1, quantity: 2 }],
    });
    expect(screen.getByText(/Request sent/)).toBeVisible();
    expect(screen.getByRole("link", { name: "Open tracking page" })).toHaveAttribute("href", tracking);
    const updates = new URL(screen.getByRole("link", { name: "Get updates on WhatsApp" }).getAttribute("href")!);
    expect(updates.pathname).toBe("/2348106865807");
    expect(updates.searchParams.get("text")).toMatch(/from Test store\. TRK-abc123abc123abc123abc123$/);
    expect(screen.queryByRole("button", { name: /Review request/ })).toBeNull();
  });

  it("keeps a phone-only request editable on failure", async () => {
    const fetchMock = vi.fn().mockResolvedValue(Response.json({ detail: "Prices changed" }, { status: 409 }));
    vi.stubGlobal("fetch", fetchMock);
    render(<StoreCatalog slug="demo" storeName="Demo" products={[product]} onlinePaymentsEnabled={false} />);
    fireEvent.click(screen.getByRole("button", { name: "Add" }));
    fireEvent.click(screen.getByRole("button", { name: /Review request/ }));
    fireEvent.change(screen.getByLabelText("Your name"), { target: { value: "Buyer" } });
    fireEvent.change(screen.getByLabelText("Phone number"), { target: { value: "08012345678" } });
    const send = screen.getByRole("button", { name: "Send invoice request" });
    await act(async () => { send.click(); });
    expect(screen.getByRole("alert")).toHaveTextContent("Prices changed");
    expect(send).toBeEnabled();
    expect(screen.getByLabelText("Phone number")).toHaveValue("08012345678");
    await act(async () => { fireEvent.change(screen.getByLabelText(/Reference photo/), {
      target: { files: [new File(["abc"], "sample.pdf", { type: "application/pdf" })] },
    }); });
    expect(screen.getByText(/Choose a JPEG/)).toBeVisible();
    expect(send).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Remove photo" }));
    expect(send).toBeEnabled();
  });

  it("registers for free tickets through the request endpoint even at an online store", async () => {
    const fetchMock = vi.fn().mockResolvedValue(Response.json({ received: true, registered: true, invoice_id: "INV-0" }));
    vi.stubGlobal("fetch", fetchMock);
    const ticket: StoreProduct = {
      ...product, name: "Meetup", price: 0,
      event: { starts_at: "2027-01-10T10:00:00Z", ends_at: null, starts_label: "Sun 10 Jan, 11:00", venue: "Yaba", online: false, sale_state: "on_sale" },
    };
    render(<StoreCatalog slug="demo" storeName="Demo" products={[ticket]} onlinePaymentsEnabled />);
    fireEvent.click(screen.getByRole("button", { name: "Add" }));
    fireEvent.click(screen.getByRole("button", { name: /Review request/ }));
    fireEvent.change(screen.getByLabelText("Your name"), { target: { value: "Ada" } });
    fireEvent.change(screen.getByLabelText("Phone number"), { target: { value: "08012345678" } });
    await act(async () => { screen.getByRole("button", { name: "Register free" }).click(); });
    expect(fetchMock.mock.calls[0][0]).toMatch(/\/public\/store\/demo\/requests$/);
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toMatchObject({ expected_total_kobo: 0, items: [{ product_id: 1, quantity: 1 }] });
    expect(screen.getByRole("status")).toHaveTextContent("You're registered");
  });

  it("keeps keyboard focus inside checkout and restores it on Escape", () => {
    vi.stubGlobal("fetch", vi.fn());
    render(<StoreCatalog slug="test" storeName="Test" products={[product]} onlinePaymentsEnabled />);
    fireEvent.click(screen.getByRole("button", { name: "Add" }));
    const opener = screen.getByRole("button", { name: /Checkout/ });
    opener.focus();
    fireEvent.click(opener);
    const dialog = screen.getByRole("dialog", { name: "Your order" });
    expect(dialog.contains(document.activeElement)).toBe(true);
    const first = within(dialog).getByRole("button", { name: "Close" });
    first.focus();
    fireEvent.keyDown(document, { key: "Tab", shiftKey: true });
    expect(dialog.contains(document.activeElement)).toBe(true);
    expect(first).not.toHaveFocus();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Checkout/ })).toHaveFocus();
  });

  it("edits quantities and removes products without leaving checkout", () => {
    checkout();
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Add one Soap" }));
    expect(screen.getByRole("button", { name: "Pay ₦2,060 + fee" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Remove Soap from order" }));
    expect(screen.getByText("Your cart is empty")).toBeVisible();
    expect(screen.getByRole("button", { name: /^Pay/ })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Continue shopping" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("does not allow more than the API's 50 units per product", () => {
    render(<StoreCatalog slug="test" storeName="Test" products={[product]} onlinePaymentsEnabled />);
    fireEvent.click(screen.getByRole("button", { name: "Add" }));
    for (let i = 1; i < 50; i++) fireEvent.click(screen.getByRole("button", { name: "Add one Soap" }));
    expect(screen.getByRole("button", { name: "Add one Soap" })).toBeDisabled();
    expect(screen.getByRole("button", { name: /Checkout/ })).toHaveTextContent("50 items");
  });

  it("shows category filters for small stores and recovers from empty searches", () => {
    render(
      <StoreCatalog
        slug="test" storeName="Test" onlinePaymentsEnabled
        products={[{ ...product, category: "Beauty" }, { ...product, id: 2, name: "Bag", category: "Clothing" }]}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Beauty" }));
    expect(screen.queryByRole("heading", { name: "Bag" })).not.toBeInTheDocument();
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "missing" } });
    expect(screen.getByText("No products match your search")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));
    expect(screen.getByRole("heading", { name: "Bag" })).toBeVisible();
    expect(screen.getByRole("heading", { name: "Soap" })).toBeVisible();
  });

  it("limits distinct products and prevents oversized bundles from bypassing that limit", () => {
    const products = Array.from({ length: 21 }, (_, index) => ({
      ...product, id: index + 1, name: `Product ${index + 1}`, bundle_label: "Essentials",
    }));
    render(<StoreCatalog slug="test" storeName="Test" products={products} onlinePaymentsEnabled />);
    expect(screen.getByRole("button", { name: "Add all" })).toBeDisabled();
    for (let i = 0; i < 20; i++) fireEvent.click(screen.getAllByRole("button", { name: "Add" })[0]);
    expect(screen.getByRole("button", { name: "Add" })).toBeDisabled();
    expect(screen.getByRole("button", { name: /Checkout/ })).toHaveTextContent("20 items");
  });

  it("explains why payment is disabled instead of leaving the buyer guessing", () => {
    render(<StoreCatalog slug="test" storeName="Test" products={[product]} onlinePaymentsEnabled />);
    fireEvent.click(screen.getByRole("button", { name: "Add" }));
    fireEvent.click(screen.getByRole("button", { name: /Checkout/ }));
    expect(screen.getByText("Enter your name to continue.")).toBeVisible();
    expect(screen.getByLabelText("Your name")).toBeVisible();
    expect(screen.getByLabelText("Phone number")).toBeVisible();
  });

  it("shows structured validation errors as readable text", async () => {
    vi.stubGlobal("fetch", vi.fn()
      .mockResolvedValueOnce(quote())
      .mockResolvedValueOnce(new Response(JSON.stringify({
        detail: [{ loc: ["body", "customer_phone"], msg: "Enter a valid phone number" }],
      }), { status: 422 })));
    checkout();
    await fetchQuote();
    fireEvent.click(screen.getByRole("button", { name: /Test courier/ }));
    await act(async () => fireEvent.click(screen.getByRole("button", { name: /^Pay/ })));
    expect(screen.getByRole("alert")).toHaveTextContent("Enter a valid phone number");
    expect(screen.queryByText("[object Object]")).not.toBeInTheDocument();
  });
});
