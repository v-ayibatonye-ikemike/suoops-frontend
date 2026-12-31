import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/demo/fashion",
}));

import { demoStore } from "@/features/marketing/demo-stores";
import { DemoStoreView } from "../demo-store-view";

describe("demo store", () => {
  it("is clearly a demo and explains ordering instead of placing one", () => {
    render(<DemoStoreView store={demoStore("auto_repair")!} />);

    expect(screen.getByText("This is a demo store. The business and prices are made up.")).toBeVisible();
    expect(screen.getByRole("link", { name: "Create yours free" })).toHaveAttribute("href", "/register?niche=auto_repair");
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Musa Auto Works");

    const [first] = screen.getAllByRole("button", { name: /book/i });
    fireEvent.click(first);
    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveTextContent(/invoice/i);
    expect(screen.getByRole("button", { name: "Close" })).toHaveFocus();

    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(first).toHaveFocus();
  });

  it("has no demo store for unknown niches", () => {
    expect(demoStore("nope")).toBeNull();
  });
});
