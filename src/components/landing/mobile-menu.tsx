"use client";

import Link from "next/link";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { useRegisterHref } from "@/hooks/use-tracking-params";

export function MobileMenu() {
  const [open, setOpen] = useState(false);
  const registerHref = useRegisterHref();
  const menuId = useId();
  const trigger = useRef<HTMLButtonElement>(null);

  const close = useCallback(() => setOpen(false), []);

  // Close on Escape key
  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        close();
        trigger.current?.focus();
      }
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [open, close]);

  // Lock body scroll when open
  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [open]);

  return (
    <div className="lg:hidden">
      <button
        ref={trigger}
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="relative z-50 inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-2 text-sm font-medium text-white hover:bg-white/10 transition-colors"
        aria-label={open ? "Close menu" : "Open menu"}
        aria-expanded={open}
        aria-controls={menuId}
      >
        {open ? (
          <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
          </svg>
        ) : (
          <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
          </svg>
        )}
        <span className="sr-only sm:not-sr-only">{open ? "Close" : "Menu"}</span>
      </button>

      {/* Overlay */}
      {open && (
        <>
          <div
            className="fixed inset-x-0 bottom-0 top-[var(--landing-nav-height)] z-40 bg-black/50"
            onClick={close}
            aria-hidden="true"
          />
          <div id={menuId} className="fixed inset-x-0 top-[var(--landing-nav-height)] z-50 max-h-[calc(100dvh-var(--landing-nav-height))] overflow-y-auto border-b border-white/10 bg-brand-evergreen px-4 pb-6 pt-4 text-white shadow-xl">
            <div className="flex flex-col gap-3">
              <Link
                href="/#for-your-business"
                onClick={close}
                className="rounded-lg px-4 py-3 text-base font-medium text-white/90 hover:bg-white/10 transition-colors"
              >
                For your business
              </Link>
              <Link
                href="/#features"
                onClick={close}
                className="rounded-lg px-4 py-3 text-base font-medium text-white/90 hover:bg-white/10 transition-colors"
              >
                Features
              </Link>
              <Link
                href="/#how-it-works"
                onClick={close}
                className="rounded-lg px-4 py-3 text-base font-medium text-white/90 hover:bg-white/10 transition-colors"
              >
                How it works
              </Link>
              <Link
                href="/#pricing"
                onClick={close}
                className="rounded-lg px-4 py-3 text-base font-medium text-white/90 hover:bg-white/10 transition-colors"
              >
                Pricing
              </Link>
              <Link
                href="/about"
                onClick={close}
                className="rounded-lg px-4 py-3 text-base font-medium text-white/90 hover:bg-white/10 transition-colors"
              >
                About
              </Link>
              <a
                href="https://support.suoops.com"
                target="_blank"
                rel="noopener noreferrer"
                onClick={close}
                className="rounded-lg px-4 py-3 text-base font-medium text-white/90 hover:bg-white/10 transition-colors"
              >
                Support
              </a>
              <hr className="border-white/10" />
              <Link
                href={registerHref}
                onClick={close}
                className="rounded-lg bg-brand-citrus px-4 py-3 text-center text-base font-semibold text-brand-evergreen transition-colors hover:bg-white"
              >
                Create free account
              </Link>
              <Link
                href="/login"
                onClick={close}
                className="rounded-lg px-4 py-3 text-center text-base font-semibold text-white/90 transition-colors hover:bg-white/10"
              >
                Sign in
              </Link>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
