import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { expect, it, vi } from "vitest";
import { getShareResults } from "@/api/analytics";
import { readableOn } from "../render";
import { ShareResults } from "../share-results";

vi.mock("@/api/analytics", () => ({ getShareResults: vi.fn() }));

it("shows the business's own fixed results and only lets it hide numbers", async () => {
  vi.mocked(getShareResults).mockImplementation(async (period, which) => ({
    period, complete: which === "last", title: period === "year" ? "2026" : "November 2026",
    dates: "1 Nov – 30 Nov 2026", business_name: "Ada's Cakes", store_url: "https://suoops.com/store/adas-cakes",
    logo: null, brand_color: "#c81e3c",
    metrics: { paid_value: 1_250_000, orders: 42, bookings: 0, customers: 31, invoices: 50, receipts: 38 },
  }));
  render(<QueryClientProvider client={new QueryClient()}><ShareResults fonts={{ heading: "Poppins", body: "Inter" }} /></QueryClientProvider>);

  expect(await screen.findByRole("img", { name: "Slide 1 of 1: Our November in numbers" })).toBeInTheDocument();
  expect(getShareResults).toHaveBeenCalledWith("month", "last");
  // Nothing on the page can change the wording or the numbers.
  expect(screen.queryByRole("textbox")).toBeNull();
  expect(screen.queryByRole("combobox")).toBeNull();
  expect(screen.getByRole("checkbox", { name: /Bookings/ })).toBeDisabled();

  const caption = () => screen.getByText(/Our November in numbers \(1 Nov/).textContent ?? "";
  expect(caption()).toContain("• ₦1.3M paid by our customers");
  expect(caption()).toContain("Order or book with us: https://suoops.com/store/adas-cakes");
  expect(caption()).toContain("Thank you for choosing Ada's Cakes.");

  fireEvent.click(screen.getByRole("checkbox", { name: /Paid by customers/ }));
  expect(caption()).not.toContain("₦1.3M");
  expect(caption()).toContain("• 42 orders placed through our store");

  fireEvent.click(screen.getByRole("radio", { name: "Year" }));
  fireEvent.click(screen.getByRole("checkbox", { name: "This period so far" }));
  await waitFor(() => expect(getShareResults).toHaveBeenLastCalledWith("year", "current"));
  expect(await screen.findByText(/Carousel of \d slides/)).toBeVisible();
});

it.each([["2026-12-29T12:00:00Z", "current"], ["2026-12-31T23:30:00Z", "last"]])(
  "opens a linked year correctly on either side of New Year in Lagos (%s)", async (now, which) => {
    vi.useFakeTimers({ now: new Date(now), toFake: ["Date"] });
    vi.mocked(getShareResults).mockClear();
    render(<QueryClientProvider client={new QueryClient()}><ShareResults year={2026} fonts={{ heading: "Poppins", body: "Inter" }} /></QueryClientProvider>);
    await waitFor(() => expect(getShareResults).toHaveBeenCalledWith("year", which));
    vi.useRealTimers();
  });

it("keeps the brand colour but makes it readable on the image background", () => {
  expect(readableOn("#bff74a", "#0b3318")).toBe("#bff74a");
  const onLight = readableOn("#ffeb3b", "#e8f5ec")!;
  const onDark = readableOn("#1a237e", "#0b3318")!;
  expect(parseInt(onLight.slice(1, 3), 16)).toBeLessThan(0xff);
  expect(parseInt(onDark.slice(1, 3), 16)).toBeGreaterThan(0x1a);
  expect(readableOn("red", "#0b3318")).toBeNull();
});
