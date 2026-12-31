import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams("ref=SIMCARD&utm_source=instagram"),
  usePathname: () => "/",
}));

import { Hero } from "../hero";
import { Navigation, CTASection } from "../layout";
import { FAQ, Features, HowItWorks } from "../features";
import { LiveStores } from "../live-stores";
import { NicheGrid } from "../niche-grid";
import { Pricing } from "../pricing";
import { NICHES } from "@/features/business-niche/niches";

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
    render(<><Navigation /><Hero /><CTASection /></>);

    const signups = screen.getAllByRole("link", { name: /create free account|create your free store link/i });
    expect(signups).toHaveLength(3);
    for (const link of signups) {
      expect(link).toHaveAttribute("href", "/register?utm_source=instagram&ref=SIMCARD");
    }
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      "One link to take orders and bookings, and get paid.",
    );
    expect(screen.getByRole("link", { name: "We'll set it up for you" })).toHaveAttribute("href", "https://support.suoops.com/contact");
    expect(screen.getByRole("link", { name: "support@suoops.com" })).toHaveAttribute("href", "mailto:support@suoops.com");
    expect(screen.getByRole("link", { name: "Chat with us on WhatsApp" }).getAttribute("href")).toMatch(/^https:\/\/wa\.me\/\d+/);
    expect(screen.getByText("Illustrative example")).toBeVisible();
    expect(screen.queryByRole("button", { name: /watch the demo/i })).toBeNull();
  });

  it("adds the niche to registration links on niche pages", () => {
    render(<CTASection niche="fashion" />);
    expect(screen.getByRole("link", { name: "Create your free store link" }))
      .toHaveAttribute("href", "/register?utm_source=instagram&ref=SIMCARD&niche=fashion");
  });

  it("switches the mock store and invoice with niche tabs, by click and keyboard", () => {
    render(<Hero />);
    const tabs = screen.getAllByRole("tab");
    expect(tabs.map((t) => t.textContent)).toEqual(["Tailor", "Mechanic", "Shortlet", "Baker", "Salon", "Hotel"]);
    const panel = screen.getByRole("tabpanel");
    expect(tabs[0]).toHaveAttribute("aria-selected", "true");
    expect(panel).toHaveTextContent("Agbada sewing");
    expect(panel).toHaveTextContent("Deposit paid · balance ₦22,500");
    expect(screen.getByRole("link", { name: "See a live store" })).toHaveAttribute("href", "/demo/fashion");

    fireEvent.click(screen.getByRole("tab", { name: "Mechanic" }));
    expect(screen.getByRole("tab", { name: "Mechanic" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tabpanel")).toHaveTextContent("Car diagnostics");
    expect(screen.getByRole("tabpanel")).toHaveTextContent("Paid in full");
    expect(screen.getByRole("link", { name: "See a live store" })).toHaveAttribute("href", "/demo/auto_repair");

    fireEvent.keyDown(screen.getByRole("tab", { name: "Mechanic" }), { key: "ArrowRight" });
    expect(screen.getByRole("tab", { name: "Shortlet" })).toHaveFocus();
    expect(screen.getByRole("tab", { name: "Shortlet" })).toHaveAttribute("tabindex", "0");
    expect(screen.getByRole("tabpanel")).toHaveTextContent("1-bedroom apartment");

    fireEvent.keyDown(screen.getByRole("tab", { name: "Shortlet" }), { key: "End" });
    expect(screen.getByRole("tab", { name: "Hotel" })).toHaveFocus();
    fireEvent.keyDown(screen.getByRole("tab", { name: "Hotel" }), { key: "ArrowRight" });
    expect(screen.getByRole("tab", { name: "Tailor" })).toHaveFocus();
    fireEvent.keyDown(screen.getByRole("tab", { name: "Tailor" }), { key: "ArrowLeft" });
    expect(screen.getByRole("tab", { name: "Hotel" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("link", { name: "See a live store" })).toHaveAttribute("href", "/demo/hotel");
  });

  it("links a tile for every niche to its /for page", () => {
    render(<NicheGrid />);
    const grid = screen.getByRole("region", { name: "What do you run?" });
    expect(grid).toHaveAttribute("id", "for-your-business");
    const links = within(grid).getAllByRole("link");
    expect(links.map((l) => l.getAttribute("href"))).toEqual(NICHES.map((n) => `/for/${n.key}`));
  });

  it("shows real stores with a count, and nothing when there are none", () => {
    const store = { slug: "ada-cakes", business_name: "Ada Cakes", logo_url: null, description: "Cakes in Ikeja", location: "Lagos" };
    const { rerender } = render(<LiveStores data={{ page: 1, page_size: 12, total: 57, stores: [store] }} />);
    expect(screen.getByRole("link", { name: /Ada Cakes/ })).toHaveAttribute("href", "/store/ada-cakes");
    expect(screen.getByText(/57 businesses/)).toBeVisible();
    rerender(<LiveStores data={{ page: 1, page_size: 12, total: 0, stores: [] }} />);
    expect(screen.queryByRole("region")).toBeNull();
    rerender(<LiveStores data={null} />);
    expect(screen.queryByRole("region")).toBeNull();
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

  it("explains the three steps and answers five accurate questions", () => {
    render(<><HowItWorks /><FAQ /></>);
    expect(screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent)).toEqual([
      "Share your link",
      "Customer orders or books",
      "Review the draft invoice, send it, get paid",
    ]);
    const faq = screen.getByRole("region", { name: "Questions business owners ask" });
    expect(faq.querySelectorAll("details")).toHaveLength(5);
    expect(screen.getByText(/do not need a CAC/)).toBeInTheDocument();
    fireEvent.click(screen.getByText("How much does SuoOps cost?"));
    expect(screen.getByText(/at least ₦50 and at most ₦200. Drafts are free/)).toBeVisible();
  });

  it("groups features by job", () => {
    render(<Features />);
    for (const name of ["Get orders & bookings", "Get paid", "Run your day", "Keep your records"]) {
      expect(screen.getByRole("heading", { level: 3, name })).toBeVisible();
    }
    expect(screen.getByRole("heading", { name: "Job cards and quotes" })).toBeVisible();
    expect(screen.getByRole("heading", { name: "Match bank transfers" })).toBeVisible();
  });

  it("states the fees plainly with no minimum sale", () => {
    const { container } = render(<Pricing />);
    expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent("Free to use. ₦50–₦200 per invoice.");
    expect(screen.getByText(/Online checkout: 3%, paid by your customer/)).toBeVisible();
    expect(container.textContent).not.toMatch(/minimum sale/i);
    expect(container.textContent).not.toMatch(/₦100, before fees/);
    fireEvent.click(screen.getByText("How fees work"));
    expect(screen.getByText(/Drafts are free/)).toBeVisible();
    expect(screen.getByText(/charged when you issue the invoice/)).toBeVisible();
    expect(screen.getByText(/even a ₦0 one/)).toBeVisible();
    expect(screen.getByText(/a ₦100,000 invoice costs ₦200. A ₦10,000 invoice costs ₦50/)).toBeVisible();
    expect(screen.getByText(/You don't pay it/)).toBeVisible();
  });
});
