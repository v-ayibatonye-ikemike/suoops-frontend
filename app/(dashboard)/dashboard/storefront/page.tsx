import { FeaturePreview } from "@/components/feature-preview";
import { PaymentsStorefrontSection } from "@/features/settings/payments-storefront-section";
import { RequestNotification } from "@/features/storefront/request-inbox";

export default function StorefrontPage() {
  return <main className="mx-auto max-w-3xl px-4 py-6 text-brand-text">
    <h1 className="text-2xl font-bold">My Storefront</h1>
    <RequestNotification />
    <FeaturePreview feature="Storefront and delivery" />
    <PaymentsStorefrontSection mode="storefront" />
  </main>;
}
