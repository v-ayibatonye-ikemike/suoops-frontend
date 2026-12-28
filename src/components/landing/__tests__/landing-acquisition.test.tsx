import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams("ref=SIMCARD&utm_source=instagram"),
}));

import { Hero } from "../hero";
import { Navigation, CTASection } from "../layout";
import { FAQ, HowItWorks, PainPoints, Trades } from "../features";
import { Pricing } from "../pricing";

describe("merchant acquisition", () => {
  it("keeps the real logo visible at mobile widths as well as desktop", () => {
    render(<Navigation />);
    const logo = within(screen.getByRole("link", { name: "SuoOps home" }))
      .getByRole("img", { name: "SuoOps" });
    expect(logo.getAttribute("src")).toContain("icon.png");
    for (let element: Element | null = logo; element; element = element.parentElement) {
      expect(element.classList.contains("hidden")).toBe(false);
    }
  });

  it("preserves referral and campaign attribution on every registration link", () => {
    render(<><Navigation /><Hero onWatchDemo={vi.fn()} /><CTASection /></>);

    const signups = screen.getAllByRole("link", { name: /create free account|create your free link/i });
    expect(signups).toHaveLength(3);
    for (const link of signups) {
      expect(link).toHaveAttribute("href", "/register?utm_source=instagram&ref=SIMCARD");
    }
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      "Take orders and bookings, send instant invoices, and get paid without the endless DMs.",
    );
    for (const link of screen.getAllByRole("link", { name: "We'll set it up for you" })) {
      expect(link).toHaveAttribute("href", "https://support.suoops.com/contact");
    }
    expect(screen.getByRole("link", { name: "support@suoops.com" })).toHaveAttribute("href", "mailto:support@suoops.com");
    expect(screen.getByText("Illustrative example")).toBeVisible();
    expect(screen.queryByRole("link", { name: "Browse shops" })).toBeNull();
  });

  it("keeps shops out of the desktop and mobile acquisition paths", () => {
    render(<Navigation />);

    const nav = screen.getByRole("navigation", { name: "Main navigation" });
    expect(nav.querySelector('a[href="/stores"]')).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Open menu" }));
    const menuId = screen.getByRole("button", { name: "Close menu" }).getAttribute("aria-controls");
    const panel = document.getElementById(menuId!);
    expect(panel).not.toBeNull();
    expect(panel?.querySelector('a[href="/stores"]')).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Close menu" }));
  });

  it("keeps sign in and signup outside the mobile menu and supports close and Escape", () => {
    render(<Navigation />);

    const nav = screen.getByRole("navigation", { name: "Main navigation" });
    expect(within(nav).getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/login");
    expect(within(nav).getByRole("link", { name: "Create free account" })).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Open menu" }));
    expect(screen.getByRole("button", { name: "Close menu" })).toHaveAttribute("aria-expanded", "true");
    expect(document.body.style.overflow).toBe("hidden");
    fireEvent.click(screen.getByRole("button", { name: "Close menu" }));
    expect(document.body.style.overflow).toBe("");
    fireEvent.click(screen.getByRole("button", { name: "Open menu" }));
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.getByRole("button", { name: "Open menu" })).toHaveFocus();
  });

  it("preserves attribution on the mobile registration link too", () => {
    render(<Navigation />);
    fireEvent.click(screen.getByRole("button", { name: "Open menu" }));
    const links = screen.getAllByRole("link", { name: "Create free account" });
    expect(links).toHaveLength(2);
    for (const link of links) expect(link).toHaveAttribute("href", "/register?utm_source=instagram&ref=SIMCARD");
    fireEvent.click(links[1]);
    expect(screen.getByRole("button", { name: "Open menu" })).toHaveAttribute("aria-expanded", "false");
  });

  it("explains personal invoicing and receipts instead of promoting previews", () => {
    render(<><HowItWorks /><FAQ /></>);
    expect(screen.getByText(/business and bank details/)).toBeVisible();
    expect(screen.getByText(/do not need a CAC/)).toBeInTheDocument();
    expect(screen.getByText(/generate a receipt/)).toBeInTheDocument();
    expect(screen.queryByText(/AI assistant/i)).toBeNull();
    fireEvent.click(screen.getByText(/Can I take storefront orders/));
    expect(screen.getByText(/Receiving an invoice request is free/)).toBeVisible();
  });

  it("shows sellers how SuoOps fits their trade", () => {
    render(<><PainPoints /><Trades /></>);
    expect(screen.getByRole("region", { name: "SuoOps answers these for you." })).toHaveAttribute("id", "storefront");
    const trades = screen.getByRole("region", { name: "Built for how you sell" });
    expect(trades).toHaveAttribute("id", "for-your-business");
    expect(within(trades).getByRole("tab", { name: "Cakes & food" })).toHaveAttribute("aria-selected", "true");
    expect(within(trades).getByText(/upload their design photo/)).toBeVisible();
    fireEvent.click(within(trades).getByRole("tab", { name: "Salons & beauty" }));
    expect(within(trades).getByRole("tabpanel")).toHaveTextContent("no double bookings");
  });

  it("shows computed examples, charge timing, fee caps and additional charges", () => {
    render(<Pricing />);
    expect(screen.getByText(/a ₦100,000 invoice costs ₦200/)).toBeVisible();
    expect(screen.getByText("Online invoices")).not.toBeVisible();
    fireEvent.click(screen.getByText("Other service fees and conditions"));
    expect(screen.getByText(/January 2027/)).toBeVisible();
    expect(screen.getByText(/a ₦100,000 order adds a ₦2,000 service fee/)).toBeVisible();
    expect(screen.getByText(/not when it is paid/)).toBeVisible();
    expect(screen.getByText(/customer pays this service fee/)).toBeVisible();
    expect(screen.getAllByText(/Minimum ₦50/)).toHaveLength(3);
    expect(screen.getByText(/payment-processing fee/)).toBeVisible();
    expect(screen.getByText(/capped at ₦200 per manual invoice/i)).toBeVisible();
    expect(screen.queryByText("See all invoice fee caps")).not.toBeInTheDocument();
  });
});
