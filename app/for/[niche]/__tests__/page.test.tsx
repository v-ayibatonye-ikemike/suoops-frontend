import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams("ref=ABC"),
  usePathname: () => "/for/fashion",
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));

import { NICHES } from "@/features/business-niche/niches";
import NicheLandingPage, { generateMetadata, generateStaticParams } from "../page";

const params = (niche: string) => ({ params: Promise.resolve({ niche }) });

describe("/for/[niche]", () => {
  it("renders the tailor page with niche and referral carried to signup", async () => {
    render(await NicheLandingPage(params("fashion")));

    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(/tailors/i);
    const signups = screen.getAllByRole("link", { name: "Create your free store link" });
    expect(signups.length).toBeGreaterThan(0);
    for (const link of signups) {
      expect(link).toHaveAttribute("href", "/register?ref=ABC&niche=fashion");
    }
    expect(screen.getByRole("link", { name: "See a demo store" })).toHaveAttribute("href", "/demo/fashion?ref=ABC");
    expect(document.body.textContent).not.toMatch(/minimum sale/i);
  });

  it("builds metadata and static params for every niche, and 404s unknown keys", async () => {
    expect(generateStaticParams()).toEqual(NICHES.map(({ key }) => ({ niche: key })));
    const meta = await generateMetadata(params("fashion"));
    expect(meta.title).toEqual({ absolute: "SuoOps for tailors in Nigeria — orders, deposits and invoices" });
    expect(meta.alternates?.canonical).toContain("/for/fashion");
    await expect(NicheLandingPage(params("nope"))).rejects.toThrow("NEXT_NOT_FOUND");
  });
});
