import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { RegisterForm } from "@/features/auth/register-form";
import { NichePreselectCapture } from "@/features/business-niche/niche-preselect-capture";

export const metadata: Metadata = {
  title: "Create your free account",
  description: "Sign up for SuoOps free. Send branded invoices on WhatsApp, take orders and see who has paid.",
};

function RegisterFormFallback() {
  return (
    <div className="flex w-full max-w-md flex-col gap-5 rounded-2xl bg-white p-5 shadow-xl animate-pulse sm:p-8">
      <div className="space-y-2 text-center">
        <div className="h-8 bg-slate-200 rounded w-48 mx-auto" />
        <div className="h-4 bg-slate-100 rounded w-full max-w-64 mx-auto" />
      </div>
      <div className="space-y-4">
        <div className="h-10 bg-slate-100 rounded" />
        <div className="h-10 bg-slate-100 rounded" />
        <div className="h-10 bg-slate-100 rounded" />
        <div className="h-10 bg-green-200 rounded" />
      </div>
    </div>
  );
}

export default function RegisterPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-brand-evergreen px-4 py-6 sm:py-10">
      <div className="flex w-full max-w-md flex-col gap-4">
        <Link href="/" className="self-center text-lg font-bold text-white" aria-label="SuoOps home">SuoOps <span className="ml-2 text-sm font-normal text-white/80">Back to home</span></Link>
        <NichePreselectCapture />
        <Suspense fallback={<RegisterFormFallback />}>
          <RegisterForm />
        </Suspense>
      </div>
    </main>
  );
}
