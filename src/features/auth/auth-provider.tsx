"use client";

import { useEffect, type ReactNode } from "react";
import { usePathname } from "next/navigation";

import { initializeAuth } from "./auth-store";

let bootstrapped = false;

// Public pages never read the session, so a logged-out visitor (e.g. ad traffic)
// shouldn't pay for a guaranteed-401 refresh call. The session is bootstrapped
// as soon as they reach any other route.
const SESSIONLESS_ROUTES = /^\/(?:invoice-app|about|privacy|terms|register|pay|verify|store|stores|track|feedback|data-deletion)?(?:\/|$)/;

export function needsSessionBootstrap(pathname: string | null): boolean {
  if (!pathname || pathname.startsWith("/auth/callback")) return false;
  return !SESSIONLESS_ROUTES.test(pathname);
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();

  useEffect(() => {
    // The OAuth callback is skipped so no refresh races the callback exchange
    // that sets the cookies.
    if (!needsSessionBootstrap(pathname)) {
      return;
    }
    if (!bootstrapped) {
      bootstrapped = true;
      void initializeAuth();
    }
  }, [pathname]);

  return <>{children}</>;
}
