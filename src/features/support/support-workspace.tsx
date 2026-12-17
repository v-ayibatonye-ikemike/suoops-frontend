"use client";
import { FeaturePreview } from "@/components/feature-preview";

import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { addSupportDetails, createSupportTicket, getSupportTickets, type SupportTicket } from "@/api/support";
import { askWebAssistant, type WebAssistantResponse } from "@/api/web-assistant";
import { useAuthStore } from "@/features/auth/auth-store";

function sessionActor(token: string | null): string | null {
  if (!token) return null;
  try {
    const payload = JSON.parse(atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))) as { sub?: unknown };
    return typeof payload.sub === "string" || typeof payload.sub === "number" ? String(payload.sub) : null;
  } catch {
    return null;
  }
}

export function SupportWorkspace() {
  const actor = sessionActor(useAuthStore((state) => state.accessToken));
  // This scopes client state only; the API independently authorizes each request.
  return <SupportAccountWorkspace key={actor ?? "signed-out"} actor={actor} />;
}

function SupportAccountWorkspace({ actor }: { actor: string | null }) {
  const tickets = useQuery({
    queryKey: ["support-tickets", actor], queryFn: getSupportTickets,
    enabled: actor !== null, retry: false, gcTime: 0,
  });
  const [subject, setSubject] = useState("");
  const [following, setFollowing] = useState<number | null>(null);
  const [message, setMessage] = useState("");
  const [question, setQuestion] = useState("");
  const [allowAI, setAllowAI] = useState(false);
  const [answer, setAnswer] = useState<WebAssistantResponse | null>(null);
  const [asking, setAsking] = useState(false);
  const [pending, setPending] = useState(false);
  const [submitted, setSubmitted] = useState<SupportTicket | null>(null);
  const [error, setError] = useState("");
  const [askError, setAskError] = useState("");
  const activeQuestion = useRef<AbortController | null>(null);
  useEffect(() => () => activeQuestion.current?.abort(), []);
  useEffect(() => {
    const reference = new URLSearchParams(window.location.search).get("reference");
    if (!reference || !/^(?:WEB-\d{1,12}|[a-f0-9]{32})$/.test(reference)) return;
    if (reference.startsWith("WEB-")) setFollowing(Number(reference.slice(4)));
    setSubject(`Follow-up: ${reference}`);
    setMessage(`Reference: ${reference}\nWhat I was trying to do:\nWhat happened:\n`);
  }, []);

  async function ask(event: React.FormEvent) {
    event.preventDefault();
    if (asking || !question.trim()) return;
    setAsking(true);
    setAskError("");
    setAnswer(null);
    const controller = new AbortController();
    activeQuestion.current = controller;
    try {
      const result = await askWebAssistant(question, "dashboard", allowAI, controller.signal);
      setAnswer(result);
      if (result.support_reference) {
        setFollowing(Number(result.support_reference.replace("WEB-", "")));
        setSubject(`Follow-up: ${result.support_reference}`);
        setMessage(`Reference: ${result.support_reference}\nWhat I was trying to do:\nWhat happened:\n`);
        void tickets.refetch();
      } else {
        setFollowing(null);
        setSubject("Help with my account");
        setMessage("What I was trying to do:\nWhat happened:\n");
      }
    } catch {
      setAskError(controller.signal.aborted
        ? "Request cancelled. No answer or ticket is confirmed; check Your tickets before resubmitting."
        : "Guidance is unavailable. You can still submit a ticket below.");
    } finally {
      setAsking(false);
      activeQuestion.current = null;
    }
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (pending) return;
    setPending(true);
    setError("");
    setSubmitted(null);
    try {
      const ticket = following
        ? await addSupportDetails(following, message)
        : await createSupportTicket({ subject, message });
      setSubmitted(ticket);
      setMessage("");
      void tickets.refetch();
    } catch {
      setError("Your request was not confirmed. Your details are still here; retry or use the public contact form.");
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="mx-auto max-w-6xl space-y-8 px-4 py-8 text-slate-900">
      <header className="border-b border-slate-200 pb-5">
        <h1 className="text-2xl font-bold tracking-tight">Help &amp; tickets</h1>
        <p className="mt-3 max-w-2xl">Find a safe next step, ask for help, and follow your tickets in one place. If you were charged, don&apos;t pay again while a payment is being checked.</p>
        <a href="https://support.suoops.com" className="mt-2 inline-flex min-h-11 items-center font-semibold underline">Browse all help guides</a>
      </header>
      <div className="grid gap-8 lg:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-7" aria-labelledby="guidance-title">
          <h2 id="guidance-title" className="text-xl font-bold">Ask SuoOps</h2>
          <FeaturePreview feature="AI assistance" />
          <p className="mt-2 text-sm text-slate-600">Answers use reviewed product guidance. Account context is read-only. This assistant cannot verify deposits or change balances.</p>
          <form onSubmit={ask} className="mt-4 space-y-4">
            <label htmlFor="support-question" className="block font-medium">What do you need help with?</label>
            <textarea id="support-question" required maxLength={2000} value={question} onChange={(e) => setQuestion(e.target.value)}
              className="min-h-24 w-full rounded-lg border border-slate-400 p-3" placeholder="I was charged but my wallet has not updated" />
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" checked={allowAI} onChange={(e) => setAllowAI(e.target.checked)} className="mt-1" />
              Use AI matching if a reviewed answer is not found (workspace preferences still apply).
            </label>
            <p className="text-xs text-slate-600">Do not include passwords, OTPs, card details or private customer information. Unresolved issues may open a deduplicated ticket with safe context.</p>
            <button disabled={asking} className="rounded-lg bg-emerald-800 px-5 py-3 font-semibold text-white disabled:opacity-60">{asking ? "Finding guidance…" : "Find a next step"}</button>
            {asking && <button type="button" onClick={() => activeQuestion.current?.abort()} className="ml-3 rounded-lg border border-slate-400 px-4 py-3 font-semibold">Cancel request</button>}
          </form>
          {askError && <p role="alert" className="mt-4 text-red-800">{askError}</p>}
          {answer && <div role="status" className="mt-5 space-y-3 rounded-xl bg-emerald-50 p-4">
            <p>{answer.message}</p>
            {answer.notice && <p className="text-sm">{answer.notice}</p>}
            {answer.sources?.filter((href) => href.startsWith("https://support.suoops.com/articles/")).map((href) =>
              <a key={href} href={href} className="block font-semibold underline">Read the related guide</a>)}
            <a href="#support-request" className="block font-semibold underline">Still stuck? Add details for support</a>
          </div>}
        </section>
        <section id="support-request" aria-labelledby="request-title" className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-7">
          <h2 id="request-title" className="text-xl font-bold">Send a support request</h2>
          {following && <p className="mt-3 text-sm">Adding details to WEB-{following}. <button type="button" className="font-semibold underline" onClick={() => { setFollowing(null); setSubject(""); setMessage(""); }}>Start a new request instead</button></p>}
          <p className="mt-2 text-sm text-slate-600">Tell us what happened and what you expected. Include a WEB- or BOT- reference if you have one. Never include a password, OTP or card number.</p>
          <form onSubmit={submit} className="mt-4 space-y-4">
            <label htmlFor="support-subject" className="block font-medium">Subject</label>
            <input id="support-subject" required readOnly={following !== null} maxLength={200} value={subject} onChange={(e) => setSubject(e.target.value)} className="w-full rounded-lg border border-slate-400 p-3" />
            <label htmlFor="support-message" className="block font-medium">What happened?</label>
            <textarea id="support-message" required maxLength={5000} value={message} onChange={(e) => setMessage(e.target.value)} className="min-h-36 w-full rounded-lg border border-slate-400 p-3" />
            <button disabled={pending || !subject.trim() || !message.trim()} className="rounded-lg bg-emerald-800 px-5 py-3 font-semibold text-white disabled:opacity-60">{pending ? "Submitting…" : "Submit request"}</button>
          </form>
          {error && <p role="alert" className="mt-4 text-red-800">{error} <a className="underline" href="https://support.suoops.com/contact">Contact support</a></p>}
          {submitted && <p role="status" className="mt-4 rounded-lg bg-emerald-50 p-4">Request recorded: <strong>{submitted.reference}</strong>. You can follow the response below.</p>}
        </section>
      </div>
      <section aria-labelledby="tickets-title" className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-7">
        <div className="flex items-center justify-between gap-3"><h2 id="tickets-title" className="text-xl font-bold">Your tickets</h2>
          <button onClick={() => void tickets.refetch()} disabled={tickets.isFetching} className="rounded-lg border border-slate-300 px-4 py-2 font-semibold">Refresh tickets</button></div>
        <p className="mt-2 text-sm text-slate-600">Only tickets linked to your signed-in account appear here. For a public contact request, keep its receipt and check your email.</p>
        {tickets.isLoading && <p role="status" className="mt-4">Loading tickets…</p>}
        {tickets.isError && <p role="alert" className="mt-4 text-red-800">Tickets could not be loaded. Refresh to try again; this does not mean your request was lost.</p>}
        {tickets.data?.length === 0 && <p className="mt-4">No account-linked tickets yet. Ask for help above whenever you need it.</p>}
        <ul className="mt-5 space-y-4">{tickets.data?.map((ticket) => <li key={ticket.id} className="rounded-xl border border-slate-200 p-4">
          <p className="text-sm font-semibold text-emerald-900">{ticket.reference} · {ticket.status.replaceAll("_", " ")}</p>
          <h3 className="mt-1 font-bold">{ticket.subject}</h3>
          <a href="#support-request" className="mt-2 inline-block text-sm font-semibold text-emerald-900 underline" onClick={() => { setFollowing(ticket.id); setSubject(`Follow-up: ${ticket.reference}`); setMessage(`Reference: ${ticket.reference}\nWhat I was trying to do:\nWhat happened:\n`); setSubmitted(null); }}>Add details to {ticket.reference}</a>
          <p className="mt-2 whitespace-pre-wrap text-sm">{ticket.message}</p>
          {ticket.response && <div className="mt-3 rounded-lg bg-emerald-50 p-3"><h4 className="font-semibold">Support response</h4><p className="whitespace-pre-wrap">{ticket.response}</p></div>}
        </li>)}</ul>
      </section>
    </main>
  );
}
