import type { Metadata } from "next";
import "./globals.css";
import { inter, poppins } from "../src/fonts";
import Script from "next/script";
import { headers } from "next/headers";
import { ReactQueryProvider } from "@/lib/react-query-provider";
import { AuthProvider } from "@/features/auth/auth-provider";
import { CookieConsent } from "@/components/cookie-consent";
import { MarketingScope } from "@/components/marketing-scope";
import { AttributionCapture, MarketingPixels } from "@/components/marketing-pixels";
import { Toaster } from "react-hot-toast";

export const metadata: Metadata = {
  metadataBase: new URL("https://suoops.com"),
  title: {
    default: "SuoOps — Orders, Bookings and Invoices for Small Businesses in Nigeria",
    template: "%s | SuoOps",
  },
  description:
    "One store link for your bio and WhatsApp Status. Customers order or book, you send a branded invoice and get paid. Free to use, ₦50–₦200 per invoice.",
  keywords: [
    "order link for WhatsApp",
    "Instagram shop link",
    "booking link Nigeria",
    "WhatsApp invoices",
    "receipts",
    "invoice",
    "expense records",
    "small business",
    "Nigeria",
  ],
  icons: {
    icon: "/icon.png",
    apple: "/apple-icon.png",
  },
  openGraph: {
    type: "website",
    locale: "en_NG",
    url: "https://suoops.com",
    siteName: "SuoOps",
    title: "SuoOps — Orders, Bookings and Invoices for Small Businesses in Nigeria",
    description:
      "One store link for your bio and WhatsApp Status. Customers order or book, you send a branded invoice and get paid. Free to use, ₦50–₦200 per invoice.",
  },
  twitter: {
    card: "summary_large_image",
    title: "SuoOps — Orders, Bookings and Invoices for Small Businesses in Nigeria",
    description:
      "One store link for your bio and WhatsApp Status. Customers order or book, you send a branded invoice and get paid. Free to use, ₦50–₦200 per invoice.",
    images: [{
      url: "/opengraph-image.png",
      alt: "SuoOps — take orders and bookings, send instant invoices and get paid",
    }],
  },
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // Per-request CSP nonce set by middleware.ts; every inline/external script needs it.
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  return (
    <html lang="en" className={`${inter.variable} ${poppins.variable}`}>
      <head>
        <script
          type="application/ld+json"
          nonce={nonce}
          dangerouslySetInnerHTML={{ __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "Organization",
            "@id": "https://suoops.com/#organization",
            name: "SuoOps",
            url: "https://suoops.com",
            logo: {
              "@type": "ImageObject",
              url: "https://suoops.com/icon.png",
              width: 1024,
              height: 1024,
            },
          }) }}
        />
      </head>
      <body className="font-body text-brand-text">
        <MarketingScope scope="tags">
        <Script
          src="https://www.googletagmanager.com/gtag/js?id=G-DB7HG9NZNN"
          strategy="afterInteractive"
          nonce={nonce}
        />
        <Script
          id="gtag-init"
          strategy="afterInteractive"
          nonce={nonce}
          dangerouslySetInnerHTML={{
            __html: `
              window.dataLayer = window.dataLayer || [];
              function gtag(){dataLayer.push(arguments);}
              gtag('js', new Date());
              // Consent Mode v2 — analytics + ads storage are denied until the
              // visitor accepts in the CookieConsent banner. A stored "granted"
              // choice is replayed here too, since the banner isn't mounted on
              // every page.
              gtag('consent', 'default', {
                ad_storage: 'denied',
                ad_user_data: 'denied',
                ad_personalization: 'denied',
                analytics_storage: 'denied',
                wait_for_update: 500,
              });
              try {
                if (localStorage.getItem('suoops_cookie_consent') === 'granted') {
                  gtag('consent', 'update', {
                    ad_storage: 'granted',
                    ad_user_data: 'granted',
                    ad_personalization: 'granted',
                    analytics_storage: 'granted',
                  });
                }
              } catch (e) {}
              gtag('config', 'G-DB7HG9NZNN');
              // Google Ads — enables conversion tracking + remarketing for the
              // AW-17976378572 account. Conversion events are fired from
              // src/lib/gtag-events.ts (send_to: AW-.../<label>).
              gtag('config', 'AW-17976378572');
            `,
          }}
        />
        <MarketingPixels nonce={nonce} />
        <AttributionCapture />
        </MarketingScope>
        <MarketingScope>
          <CookieConsent />
        </MarketingScope>
        <ReactQueryProvider>
          <AuthProvider>
            {children}
            <Toaster
              position="top-right"
              toastOptions={{
                duration: 4000,
                style: {
                  borderRadius: "12px",
                  background: "#0B3318",
                  color: "#fff",
                  fontSize: "14px",
                  fontWeight: 500,
                  boxShadow: "0 10px 30px rgba(11,51,24,0.25)",
                  border: "1px solid rgba(255,255,255,0.08)",
                  padding: "12px 16px",
                },
                success: {
                  iconTheme: { primary: "#14B56A", secondary: "#fff" },
                },
                error: {
                  iconTheme: { primary: "#E11D48", secondary: "#fff" },
                  style: {
                    background: "#1f0b0b",
                    border: "1px solid rgba(225,29,72,0.4)",
                  },
                },
              }}
            />
          </AuthProvider>
        </ReactQueryProvider>
      </body>
    </html>
  );
}
