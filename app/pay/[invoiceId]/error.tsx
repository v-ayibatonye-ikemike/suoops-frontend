"use client";

import { PublicErrorPage } from "@/components/public-error-page";

export default function PayError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <PublicErrorPage
      error={error}
      reset={reset}
      title="This invoice couldn't load"
      message="Something went wrong while opening this invoice. Please try again in a moment. If you already paid, you don&apos;t need to pay again."
    />
  );
}
