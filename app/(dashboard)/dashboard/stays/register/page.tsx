"use client";

import { StaysNav } from "@/features/stays/stays-nav";
import { GuestRegister } from "@/features/stays/guest-register";

export default function GuestRegisterPage() {
  return <main className="mx-auto max-w-3xl space-y-4 px-4 py-6 text-brand-text">
    <StaysNav />
    <div>
      <h1 className="text-2xl font-bold">Guest register</h1>
      <p className="text-sm text-brand-textMuted">A private record of who stayed with you.</p>
    </div>
    <GuestRegister />
  </main>;
}
