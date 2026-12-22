import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { CommerceAI } from "../commerce-ai";
import { Features, Professional } from "../features";
import { Protection } from "../protection";

describe("landing commerce positioning", () => {
  it("presents grounded commerce intelligence with human control", () => {
    render(<CommerceAI />);

    expect(
      screen.getByRole("heading", {
        name: "Know what needs attention before it becomes a problem",
      }),
    ).toBeVisible();
    expect(
      screen.getByText("Commerce intelligence grounded in your real business"),
    ).toBeVisible();
    expect(screen.getByText("See the signal")).toBeVisible();
    expect(screen.getByText("Take the next best step")).toBeVisible();
    expect(screen.getByText("Keep decisions grounded")).toBeVisible();
    expect(
      screen.getByText(/AI cannot send reminders, change stock/),
    ).toBeVisible();
  });

  it("covers operations beyond invoicing", () => {
    render(<Features />);

    expect(screen.getByRole("heading", { name: "Get paid and know who paid" })).toBeVisible();
    expect(screen.getByRole("heading", { name: "Match bank alerts" })).toBeVisible();
    expect(screen.getByRole("heading", { name: "Bring customers back" })).toBeVisible();
    expect(screen.getByText(/Quick Sale receipts/)).toBeVisible();
  });

  it("keeps looking professional, invoicing, expenses and tax up front", () => {
    render(<Professional />);
    expect(screen.getByRole("heading", { name: "Look professional and stay on top of your money" })).toBeVisible();
    for (const name of ["Branded invoices and receipts", "Invoice in seconds", "Track expenses", "Tax-ready records"]) {
      expect(screen.getByRole("heading", { name })).toBeVisible();
    }
  });

  it("describes evidence-based buyer protection without promising an outcome", () => {
    render(<Protection />);

    expect(
      screen.getByText(/evidence-based review before funds are released/),
    ).toBeVisible();
    expect(screen.queryByText(/get a refund if it.*not resolved/i)).not.toBeInTheDocument();
  });
});
