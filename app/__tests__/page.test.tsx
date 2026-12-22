import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/components/landing/hero", () => ({
  Hero: () => <div data-testid="hero" />,
}));
vi.mock("@/components/landing/marketplace", () => ({
  Marketplace: () => <div data-testid="marketplace" />,
}));
vi.mock("@/components/landing/features", () => ({
  Features: () => <div data-testid="features" />,
  HowItWorks: () => <div data-testid="how-it-works" />,
  PainPoints: () => <div data-testid="pain-points" />,
  Professional: () => <div data-testid="professional" />,
  Trades: () => <div data-testid="trades" />,
  FAQ: () => <div data-testid="faq" />,
}));
vi.mock("@/components/landing/commerce-ai", () => ({
  CommerceAI: () => <div data-testid="commerce-ai" />,
}));
vi.mock("@/components/landing/protection", () => ({
  Protection: () => <div data-testid="protection" />,
}));
vi.mock("@/components/landing/pricing", () => ({
  Pricing: () => <div data-testid="pricing" />,
}));
vi.mock("@/components/landing/testimonials", () => ({
  Testimonials: () => <div data-testid="testimonials" />,
}));
vi.mock("@/components/landing/layout", () => ({
  Navigation: () => <div data-testid="navigation" />,
  CTASection: () => <div data-testid="cta" />,
  Footer: () => <div data-testid="footer" />,
  VideoModal: () => null,
}));

import HomePage from "../page";

describe("landing page", () => {
  it("leads with merchant value and keeps the page focused", () => {
    render(<HomePage />);

    const navigation = screen.getByTestId("navigation");
    const main = screen.getByRole("main");
    const hero = screen.getByTestId("hero");

    expect(navigation.nextElementSibling).toBe(main);
    expect(main.firstElementChild).toBe(hero);
    expect(screen.queryByTestId("marketplace")).not.toBeInTheDocument();
    expect(screen.queryByTestId("commerce-ai")).not.toBeInTheDocument();
    expect(screen.queryByTestId("protection")).not.toBeInTheDocument();
    expect(Array.from(main.children).map((child) => child.getAttribute("data-testid")))
      .toEqual(["hero", "professional", "pain-points", "how-it-works", "trades", "features", "testimonials", "pricing", "faq", "cta"]);
  });
});
