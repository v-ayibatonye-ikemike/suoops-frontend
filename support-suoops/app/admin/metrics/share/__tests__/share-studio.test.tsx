import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { ShareStudio } from "../share-studio";

const auth = vi.hoisted(() => ({ value: {} as Record<string, unknown> }));
vi.mock("../../../auth-context", () => ({ useAdminAuth: () => auth.value }));

afterEach(() => vi.restoreAllMocks());

it("loads the last completed period, hides zero numbers and builds the caption", async () => {
  const authFetch = vi.fn(async (url: string) => Response.json({
    period: url.includes("period=year") ? "year" : "month", complete: !url.includes("which=current"),
    title: url.includes("period=year") ? "2026" : "November 2026", dates: "1 Nov – 30 Nov 2026",
    metrics: { paid_value: 48_250_000, invoices: 12_400, storefront_orders: 5, total_businesses: 2303,
      receipts: 0, active_businesses: 643, new_businesses: 163, expenses_tracked: 0 },
  }));
  auth.value = { token: "t", authFetch };
  render(<ShareStudio fonts={{ heading: "Poppins", body: "Inter" }} />);

  expect(await screen.findByDisplayValue("November, closed.")).toBeVisible();
  expect(authFetch).toHaveBeenCalledWith("https://api.suoops.com/admin/metrics/share?period=month&which=last");
  expect(screen.getByRole("checkbox", { name: /Receipts issued/ })).toBeDisabled();
  expect(screen.getByRole("checkbox", { name: /Storefront orders/ })).toBeChecked();
  expect(screen.getByText("Low")).toBeVisible();
  expect(screen.getByRole("img", { name: "Slide 1 of 1: November, closed." })).toBeInTheDocument();

  fireEvent.click(screen.getByRole("checkbox", { name: /Value of invoices paid/ }));
  const caption = (screen.getByLabelText("Caption") as HTMLTextAreaElement).value;
  expect(caption).toContain("• 12.4k orders written down, not remembered");
  expect(caption).not.toContain("₦48.3M");

  fireEvent.click(screen.getByRole("radio", { name: "Year" }));
  fireEvent.click(screen.getByRole("checkbox", { name: "Current period so far" }));
  await waitFor(() => expect(authFetch).toHaveBeenLastCalledWith("https://api.suoops.com/admin/metrics/share?period=year&which=current"));
  expect(await screen.findByText(/Carousel of \d slides/)).toBeVisible();
});
