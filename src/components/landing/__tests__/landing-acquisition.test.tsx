import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams("ref=SIMCARD&utm_source=instagram"),
}));

import { Hero } from "../hero";
import { Navigation, CTASection } from "../layout";
import { FAQ, HowItWorks } from "../features";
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

    for (const link of screen.getAllByRole("link", { name: /create free account/i })) {
      expect(link).toHaveAttribute("href", "/register?utm_source=instagram&ref=SIMCARD");
    }
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Run your business like a professional");
    expect(screen.getByText(/Illustrative example/)).toBeVisible();
    for (const link of screen.getAllByRole("link", { name: "Browse shops" })) {
      expect(link).toHaveAttribute("href", "/stores");
    }
  });

  it("provides buyer links outside the menu for both desktop and mobile layouts", () => {
    render(<Navigation />);

    const nav = screen.getByRole("navigation", { name: "Main navigation" });
    const buyerLinks = within(nav).getAllByRole("link", { name: "Browse shops" });
    expect(buyerLinks).toHaveLength(2);
    for (const link of buyerLinks) expect(link).toHaveAttribute("href", "/stores");
    fireEvent.click(screen.getByRole("button", { name: "Open menu" }));
    const menuId = screen.getByRole("button", { name: "Close menu" }).getAttribute("aria-controls");
    const panel = document.getElementById(menuId!);
    expect(panel).not.toBeNull();
    for (const link of buyerLinks) expect(panel).not.toContainElement(link);
    fireEvent.click(screen.getByRole("button", { name: "Close menu" }));
    for (const link of buyerLinks) expect(link).toBeInTheDocument();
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

  it("explains real requirements and protection limits", () => {
    render(<><HowItWorks /><FAQ /></>);
    expect(screen.getByText(/Add your business and bank details/)).toBeVisible();
    expect(screen.getByRole("link", { name: "protection terms" })).toHaveAttribute("href", "/terms");
    expect(screen.getByText(/refunds are not automatic/)).toBeInTheDocument();
    expect(screen.getByText(/do not automatically send reminders/)).toBeInTheDocument();
  });

  it("shows computed examples, charge timing, fee caps and additional charges", () => {
    render(<Pricing />);
    expect(screen.getByText(/a ₦100,000 invoice costs ₦400/)).toBeVisible();
    expect(screen.getByText(/a ₦100,000 order adds a ₦2,000 service fee/)).toBeVisible();
    expect(screen.getByText(/not when it is paid/)).toBeVisible();
    expect(screen.getByText(/customer pays this service fee/)).toBeVisible();
    expect(screen.getAllByText(/Minimum ₦50/)).toHaveLength(3);
    expect(screen.getByText(/payment-processing fee/)).toBeVisible();
    fireEvent.click(screen.getByText("See all invoice fee caps"));
    expect(screen.getByText(/₦1,000 from ₦5,000,000/)).toBeInTheDocument();
    expect(screen.getByText(/₦2,000 from ₦10,000,000/)).toBeInTheDocument();
  });
});
