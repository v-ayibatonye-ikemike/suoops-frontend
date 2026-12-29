import type { Metadata } from "next";

const SITE_URL = "https://suoops.com";

/**
 * Canonical + Open Graph for a public page. A page-level `openGraph` replaces
 * the root layout's, so the shared site fields are repeated here.
 */
export function publicPageSeo(path: string, title: string, description: string): Pick<Metadata, "alternates" | "openGraph"> {
  return {
    alternates: { canonical: path },
    openGraph: {
      type: "website",
      locale: "en_NG",
      siteName: "SuoOps",
      url: `${SITE_URL}${path}`,
      title,
      description,
    },
  };
}
