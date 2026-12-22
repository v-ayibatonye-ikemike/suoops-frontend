import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { expect, it, vi } from "vitest";
import { getShareResults } from "@/api/analytics";
import { ShareResults } from "../share-results";

vi.mock("@/api/analytics", () => ({ getShareResults: vi.fn() }));

it("shows the business's own fixed results and only lets it hide numbers", async () => {
  vi.mocked(getShareResults).mockImplementation(async (period, which) => ({
    period, complete: which === "last", title: period === "year" ? "2026" : "November 2026",
    dates: "1 Nov – 30 Nov 2026", business_name: "Ada's Cakes", store_url: "https://suoops.com/store/adas-cakes",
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
