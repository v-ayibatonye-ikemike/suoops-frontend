import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/components/landing/hero", () => ({ Hero: () => <div data-testid="hero" /> }));
vi.mock("@/components/landing/niche-grid", () => ({ NicheGrid: () => <div data-testid="niche-grid" /> }));
vi.mock("@/components/landing/live-stores", () => ({
  LiveStores: ({ data }: { data: unknown }) => (data ? <div data-testid="live-stores" /> : null),
}));
vi.mock("@/components/landing/features", () => ({
  Features: () => <div data-testid="features" />,
  HowItWorks: () => <div data-testid="how-it-works" />,
  FAQ: () => <div data-testid="faq" />,
}));
vi.mock("@/components/landing/pricing", () => ({ Pricing: () => <div data-testid="pricing" /> }));
vi.mock("@/components/landing/testimonials", () => ({ Testimonials: () => <div data-testid="testimonials" /> }));
vi.mock("@/components/landing/layout", () => ({
  Navigation: () => <div data-testid="navigation" />,
  CTASection: () => <div data-testid="cta" />,
  Footer: () => <div data-testid="footer" />,
}));

import HomePage from "../home-page";

const order = () => Array.from(screen.getByRole("main").children).map((child) => child.getAttribute("data-testid"));

describe("landing page", () => {
  it("leads with the hero and follows the new structure", () => {
    render(<HomePage liveStores={{ page: 1, page_size: 12, total: 40, stores: [] }} />);
    expect(screen.getByTestId("navigation").nextElementSibling).toBe(screen.getByRole("main"));
    expect(order()).toEqual(["hero", "niche-grid", "how-it-works", "live-stores", "features", "pricing", "testimonials", "faq", "cta"]);
  });

  it("drops the live stores section when the directory is unavailable", () => {
    render(<HomePage liveStores={null} />);
    expect(order()).not.toContain("live-stores");
  });
});
