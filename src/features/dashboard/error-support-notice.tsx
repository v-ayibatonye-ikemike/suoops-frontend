"use client";

import { useEffect, useRef, useState } from "react";
import { isAxiosError } from "axios";
import { reportWebIncident } from "@/api/support";
import { useAuthStore } from "@/features/auth/auth-store";

export function ErrorSupportNotice({ error, tone = "dark" }: { error?: Error; tone?: "dark" | "light" }) {
  const sent = useRef(false);
  const [status, setStatus] = useState("You can contact support for help.");
  useEffect(() => {
    if (sent.current || !useAuthStore.getState().accessToken) return;
    const path = window.location.pathname;
    if (!path.startsWith("/dashboard") || path.startsWith("/dashboard/support")) return;
    sent.current = true;
    if (isAxiosError<{ support_reference?: unknown }>(error) && (error.response?.status ?? 0) >= 500) {
      const reference = error.response?.data?.support_reference;
      setStatus(typeof reference === "string" && /^WEB-\d+$/.test(reference)
        ? `Issue recorded: ${reference}. Open Help & tickets to add details.`
        : "Automatic reporting is unavailable. Please contact support; no ticket is confirmed.");
      return;
    }
    setStatus("Recording a safe issue report…");
    // Error messages, stack traces, queries and customer data are never sent.
    void reportWebIncident(path.split("/").slice(0, 3).join("/")).then(
      ({ reference }) => setStatus(`Issue recorded: ${reference}. Open Help & tickets to add details.`),
      () => setStatus("Automatic reporting failed. Please contact support; no ticket is confirmed."),
    );
  }, [error]);
  return (
    <div className="mt-4 space-y-3">
      <p role="status" className="text-sm">{status}</p>
      <a href="/dashboard/support" className={`inline-flex rounded-lg px-4 py-3 font-semibold text-emerald-950 ${tone === "light" ? "border border-slate-300 bg-white hover:bg-slate-100" : "bg-white"}`}>
        Help &amp; tickets
      </a>
      <a href="https://support.suoops.com/contact" className="block text-sm underline">
        Cannot open the dashboard? Contact support
      </a>
    </div>
  );
}
