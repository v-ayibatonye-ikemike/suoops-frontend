"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { interpretInvoice, type InterpretedInvoice, type PriceBasis } from "./invoice-interpretation";

type Props = {
  currency: "NGN" | "USD";
  onApply: (draft: InterpretedInvoice["draft"]) => void;
};

export function InvoiceDescriptionHelper({ currency, onApply }: Props) {
  const id = useId();
  const [text, setText] = useState("");
  const [result, setResult] = useState<InterpretedInvoice | null>(null);
  const [choices, setChoices] = useState<Record<string, PriceBasis>>({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [applied, setApplied] = useState(false);
  const version = useRef(0);

  useEffect(() => {
    version.current += 1;
    setResult(null);
    setChoices({});
    setLoading(false);
    setError(null);
    setApplied(false);
    return () => { version.current += 1; };
  }, [currency]);

  async function prepare() {
    const requestVersion = ++version.current;
    setLoading(true);
    setError(null);
    setApplied(false);
    try {
      const response = await interpretInvoice(text, currency, choices);
      if (requestVersion === version.current) setResult(response);
    } catch (failure) {
      if (requestVersion !== version.current) return;
      const detail = (failure as { response?: { data?: { detail?: unknown } } }).response?.data?.detail;
      setError(typeof detail === "string" ? detail : "Unable to interpret this description. Try again or fill the form manually.");
      setResult(null);
    } finally {
      if (requestVersion === version.current) setLoading(false);
    }
  }

  return (
    <section aria-labelledby={`${id}-title`} className="space-y-3 rounded-xl border border-brand-border bg-brand-background p-4 [overflow-wrap:anywhere]">
      <h3 id={`${id}-title`} className="text-sm font-semibold text-brand-text">Start with a description</h3>
      <p id={`${id}-help`} className="text-xs text-brand-textMuted">
        Try: Invoice Ada, 4 shirts at 6000 each. Draft only; nothing is saved or sent.
      </p>
      <label htmlFor={`${id}-text`} className="sr-only">Invoice description</label>
      <textarea
        id={`${id}-text`}
        aria-describedby={`${id}-help`}
        value={text}
        maxLength={4000}
        rows={2}
        className="w-full rounded-lg border border-brand-border bg-white px-3 py-2 text-sm text-brand-text focus:border-brand-primary focus:ring-2 focus:ring-brand-primary/20"
        onChange={(event) => {
          version.current += 1;
          setText(event.target.value);
          setResult(null);
          setChoices({});
          setError(null);
          setLoading(false);
          setApplied(false);
        }}
      />
      <Button
        type="button"
        variant="secondary"
        disabled={loading || !text.trim() || Boolean(result?.ambiguities.some((item) => !choices[String(item.line_index)]))}
        onClick={() => { void prepare(); }}
      >
        {loading ? "Interpreting…" : result?.ambiguities.length ? "Resolve price choices" : "Prepare draft"}
      </Button>
      {loading && <p role="status" className="text-sm text-brand-textMuted">Preparing a reviewable draft. Nothing is being created.</p>}
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      {result && !loading && (
        <div className="space-y-3" aria-label="Interpreted invoice draft">
          {result.ambiguities.map((item) => (
            <fieldset key={item.line_index} className="space-y-2 rounded-lg border border-amber-200 bg-amber-50 p-3">
              <legend className="text-sm font-medium text-brand-text">
                Line {item.line_index + 1}: {item.quantity} {item.description} — what does {currency} {item.stated_amount} mean?
              </legend>
              {item.options.map((option) => (
                <label key={option.basis} className="block text-sm text-brand-text">
                  <input
                    type="radio"
                    name={`${id}-price-${item.line_index}`}
                    value={option.basis}
                    checked={choices[String(item.line_index)] === option.basis}
                    disabled={Boolean(option.unavailable_reason)}
                    onChange={() => setChoices((current) => ({ ...current, [item.line_index]: option.basis }))}
                    className="mr-2"
                  />
                  {option.basis === "total" ? "Line total" : "Price each"}
                  {option.unavailable_reason
                    ? ` — ${option.unavailable_reason}`
                    : ` — ${currency} ${option.unit_price} each, ${currency} ${option.line_total} line total`}
                </label>
              ))}
            </fieldset>
          ))}
          <div className="text-sm text-brand-text">
            <p>Customer: {result.draft.customer_name ?? "Add in form"}</p>
            {result.draft.customer_phone && <p>Phone: {result.draft.customer_phone}</p>}
            {result.draft.customer_email && <p>Email: {result.draft.customer_email}</p>}
            {result.draft.due_date && <p>Due: {result.draft.due_date}</p>}
            <ul className="list-inside list-disc">
              {result.draft.lines.map((line, index) => (
                <li key={index}>
                  {line.quantity} × {line.description ?? "Add description"}: {line.unit_price === null ? "Add or clarify price" : `${currency} ${line.unit_price} each`}
                  {line.line_total !== null && ` — ${currency} ${line.line_total} total`}
                </li>
              ))}
            </ul>
            <p>Draft total: {result.draft.total === null ? "Needs prices" : `${currency} ${result.draft.total}`}</p>
          </div>
          {result.guidance.map((message) => <p key={message} className="text-xs text-brand-textMuted">{message}</p>)}
          <Button
            type="button"
            variant="secondary"
            disabled={Boolean(result.ambiguities.length) || applied}
            onClick={() => { onApply(result.draft); setApplied(true); }}
          >
            Use draft in empty fields
          </Button>
        </div>
      )}
      {applied && (
        <p role="status" className="text-sm text-brand-text">
          Draft applied to empty fields only. Existing customer details and items were kept.
          Review the form before creating.
        </p>
      )}
    </section>
  );
}
