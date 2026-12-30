import type { Metadata } from "next";

import { loadLiveStores } from "@/components/landing/live-stores";
import HomePage from "./home-page";

const TITLE = "SuoOps — One link to take orders and bookings, and get paid";
const DESCRIPTION =
  "One store link for your bio and WhatsApp Status. Customers order or book, you send a branded invoice and get paid. Free to use, ₦50–₦200 per invoice.";

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    locale: "en_NG",
    url: "https://suoops.com",
    siteName: "SuoOps",
    title: TITLE,
    description: DESCRIPTION,
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: DESCRIPTION,
    images: [{ url: "/opengraph-image.png", alt: "SuoOps — one link to take orders and bookings, and get paid" }],
  },
};

// Live stores are cached and refreshed hourly so the page stays static and fast.
export const revalidate = 3600;

export default async function Page() {
  const liveStores = await loadLiveStores();
  return <HomePage liveStores={liveStores} />;
}
