"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect } from "react";
import * as Sentry from "@sentry/nextjs";

type Props = {
  error: Error & { digest?: string };
  reset: () => void;
  title: string;
  message: string;
};

/** Friendly crash screen for public buyer pages (store, pay). */
export function PublicErrorPage({ error, reset, title, message }: Props) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      <header className="bg-brand-evergreen px-4 py-3">
        <Link href="/" aria-label="SuoOps home" className="inline-flex min-h-11 items-center gap-2">
          <Image src="/icon.png" alt="" width={32} height={32} className="h-8 w-8 rounded-lg" />
          <span className="text-lg font-bold text-white">SuoOps</span>
        </Link>
      </header>
      <main className="flex flex-1 items-center justify-center px-6 py-12">
        <div role="alert" className="max-w-md text-center">
          <h1 className="font-heading text-2xl font-semibold text-slate-900">{title}</h1>
          <p className="mt-3 text-sm text-slate-600">{message}</p>
          {error.digest ? <p className="mt-2 text-xs text-slate-500">Ref: {error.digest}</p> : null}
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => reset()}
              className="min-h-11 rounded-full bg-brand-jade px-6 py-2 text-sm font-semibold text-white transition hover:bg-brand-teal"
            >
              Try again
            </button>
            <Link
              href="/"
              className="inline-flex min-h-11 items-center rounded-full border border-slate-300 px-6 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-100"
            >
              Go to SuoOps home
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
