import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";

vi.mock("../../fonts", () => ({
  inter: { variable: "font-inter" },
  poppins: { variable: "font-poppins" },
}));
vi.mock("next/script", () => ({ default: () => null }));
vi.mock("next/headers", () => ({
  headers: async () => new Headers({ "x-nonce": "test-nonce" }),
}));
vi.mock("@/lib/react-query-provider", () => ({
  ReactQueryProvider: ({ children }: { children: ReactNode }) => children,
}));
vi.mock("@/features/auth/auth-provider", () => ({
  AuthProvider: ({ children }: { children: ReactNode }) => children,
}));
vi.mock("@/components/cookie-consent", () => ({ CookieConsent: () => null }));
vi.mock("react-hot-toast", () => ({ Toaster: () => null }));
vi.mock("next/navigation", () => ({
  usePathname: () => "/",
  permanentRedirect: vi.fn(() => { throw new Error("NEXT_REDIRECT"); }),
}));

import { permanentRedirect } from "next/navigation";
import RootLayout, { metadata } from "../../../app/layout";
import manifest from "../../../app/manifest";
import { GET as redirectSocialImage } from "../../../app/opengraph-image/route";

function asset(name: string) {
  return readFileSync(resolve(process.cwd(), "app", name));
}

it("publishes the canonical SuoOps logo in organization structured data", async () => {
  const html = renderToStaticMarkup(await RootLayout({ children: "Page content" }));
  const document = new DOMParser().parseFromString(html, "text/html");
  const script = document.querySelector('script[type="application/ld+json"]')!;
  expect(script.getAttribute("nonce")).toBe("test-nonce");
  const schema = JSON.parse(script.textContent!);
  expect(schema).toMatchObject({
    "@context": "https://schema.org",
    "@type": "Organization",
    name: "SuoOps",
    url: "https://suoops.com",
    logo: {
      "@type": "ImageObject",
      url: "https://suoops.com/icon.png",
      width: 1024,
      height: 1024,
    },
  });
});

it("ships the branded share image as a static asset instead of a runtime fallback", () => {
  const image = asset("opengraph-image.png");
  expect(image.subarray(0, 8).toString("hex")).toBe("89504e470d0a1a0a");
  expect([image.readUInt32BE(16), image.readUInt32BE(20)]).toEqual([1200, 630]);
  expect(metadata.twitter).toMatchObject({
    card: "summary_large_image",
    images: [{ url: "/opengraph-image.png", alt: expect.stringContaining("SuoOps") }],
  });
  expect(asset("opengraph-image.alt.txt").toString()).toContain("SuoOps");
});

it("ships a conventional favicon and declares the actual app icon dimensions", () => {
  const favicon = asset("favicon.ico");
  expect(favicon.readUInt16LE(2)).toBe(1);
  expect(favicon.readUInt16LE(4)).toBe(3);
  expect([favicon[6], favicon[22], favicon[38]]).toEqual([16, 32, 48]);
  for (const icon of manifest().icons ?? []) {
    const png = asset(icon.src.replace("/", ""));
    expect(icon.sizes).toBe(`${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`);
  }
});

it("preserves old social image URLs through an application-level permanent redirect", () => {
  expect(() => redirectSocialImage()).toThrow("NEXT_REDIRECT");
  expect(permanentRedirect).toHaveBeenCalledWith("/opengraph-image.png");
});
