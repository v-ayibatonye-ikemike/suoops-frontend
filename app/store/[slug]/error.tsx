"use client";

import { PublicErrorPage } from "@/components/public-error-page";

export default function StoreError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <PublicErrorPage
      error={error}
      reset={reset}
      title="This store couldn't load"
      message="Something went wrong while opening this store. Please try again in a moment."
    />
  );
}
