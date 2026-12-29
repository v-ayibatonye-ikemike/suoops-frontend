"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";

import { LoginForm } from "@/features/auth/login-form";

function LoginContent() {
  const searchParams = useSearchParams();
  const reason = searchParams?.get("reason");
  const registered = searchParams?.get("registered");
  
  let message: string | null = null;
  let messageType: "info" | "success" = "info";
  
  if (reason === "expired") {
    message = "Your session expired. Please sign in again.";
    messageType = "info";
  } else if (registered === "true") {
    message = "Account created successfully! Please sign in.";
    messageType = "success";
  }

  return (
    <>
      {message ? (
        <p
          className={
            messageType === "success"
              ? "rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700"
              : "rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-700"
          }
          role="alert"
        >
          {message}
        </p>
      ) : null}
      <LoginForm />
    </>
  );
}

export default function LoginPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-brand-evergreen px-4 py-6 sm:py-10">
      <div className="flex w-full max-w-md flex-col gap-4">
        <Link href="/" className="self-center text-lg font-bold text-white" aria-label="SuoOps home">SuoOps <span className="ml-2 text-sm font-normal text-white/80">Back to home</span></Link>
        <Suspense fallback={<div role="status" className="text-center text-sm text-white/90">Loading...</div>}>
          <LoginContent />
        </Suspense>
      </div>
    </main>
  );
}
