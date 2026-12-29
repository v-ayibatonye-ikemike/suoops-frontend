"use client";

import { Lock } from "lucide-react";

import type { Product, StayFields } from "./types";

const input =
  "w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 px-3 py-2 text-sm focus:border-brand-jade focus:outline-none focus:ring-1 focus:ring-brand-jade";
const labelCls = "block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1";
const hint = "mt-1 text-xs text-gray-500";

export function stayDefaults(): StayFields {
  return { units_available: 1, min_nights: 1, check_in_time: "14:00", check_out_time: "12:00" };
}

const num = (value: unknown) => (value == null || value === "" ? null : Number(value));

export function stayFieldsFrom(product: Product): StayFields {
  return {
    weekend_price: num(product.weekend_price),
    units_available: product.units_available ?? 1,
    min_nights: product.min_nights ?? 1,
    max_nights: product.max_nights ?? null,
    max_guests: product.max_guests ?? null,
    check_in_time: product.check_in_time ?? "14:00",
    check_out_time: product.check_out_time ?? "12:00",
    cleaning_fee: num(product.cleaning_fee),
    caution_fee: num(product.caution_fee),
    house_rules: product.house_rules ?? null,
    stay_address: product.stay_address ?? null,
    stay_directions: product.stay_directions ?? null,
  };
}

/** Same limits as the server, so the host sees the problem before saving. */
export function stayFieldsError(value: StayFields): string | null {
  const units = value.units_available ?? 1;
  if (!Number.isInteger(units) || units < 1 || units > 500) return "Rooms or units must be between 1 and 500.";
  const min = value.min_nights ?? 1;
  if (!Number.isInteger(min) || min < 1 || min > 365) return "Minimum nights must be between 1 and 365.";
  if (value.max_nights != null && (value.max_nights < min || value.max_nights > 365)) {
    return "Maximum nights can't be less than minimum nights.";
  }
  if (value.max_guests != null && (value.max_guests < 1 || value.max_guests > 100)) return "Guests must be between 1 and 100.";
  if (value.weekend_price != null && Number(value.weekend_price) <= 0) return "Leave the weekend price blank or enter an amount above 0.";
  return null;
}

const intOrNull = (raw: string) => (raw === "" ? null : Math.trunc(Number(raw)));
const moneyOrNull = (raw: string) => (raw === "" ? null : Number(raw));

/** Stay-only fields on the product form (nightly price is the main price field). */
export function StayFieldsSection({ formId, symbol, value, onChange }: {
  formId: string;
  symbol: string;
  value: StayFields;
  onChange: (patch: Partial<StayFields>) => void;
}) {
  const id = (name: string) => `${formId}-stay-${name}`;
  return (
    <fieldset className="space-y-4 rounded-xl border border-gray-200 p-4 dark:border-gray-700">
      <legend className="px-1 text-sm font-semibold text-gray-900 dark:text-white">Stay details</legend>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label htmlFor={id("weekend")} className={labelCls}>
            Weekend price ({symbol}) <span className="font-normal text-gray-400">(optional)</span>
          </label>
          <input id={id("weekend")} type="number" min="0" step="0.01" inputMode="decimal" className={input}
            value={value.weekend_price ?? ""} placeholder="Same as nightly"
            onChange={(e) => onChange({ weekend_price: moneyOrNull(e.target.value) })} />
          <p className={hint}>Friday and Saturday nights.</p>
        </div>
        <div>
          <label htmlFor={id("units")} className={labelCls}>Rooms or units</label>
          <input id={id("units")} type="number" min="1" max="500" inputMode="numeric" className={input}
            value={value.units_available ?? ""} onChange={(e) => onChange({ units_available: intOrNull(e.target.value) ?? 1 })} />
          <p className={hint}>How many identical ones you have.</p>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-3">
        <div>
          <label htmlFor={id("min")} className={labelCls}>Min nights</label>
          <input id={id("min")} type="number" min="1" max="365" inputMode="numeric" className={input}
            value={value.min_nights ?? ""} onChange={(e) => onChange({ min_nights: intOrNull(e.target.value) ?? 1 })} />
        </div>
        <div>
          <label htmlFor={id("max")} className={labelCls}>Max nights</label>
          <input id={id("max")} type="number" min="1" max="365" inputMode="numeric" className={input} placeholder="Any"
            value={value.max_nights ?? ""} onChange={(e) => onChange({ max_nights: intOrNull(e.target.value) })} />
        </div>
        <div>
          <label htmlFor={id("guests")} className={labelCls}>Max guests</label>
          <input id={id("guests")} type="number" min="1" max="100" inputMode="numeric" className={input} placeholder="Any"
            value={value.max_guests ?? ""} onChange={(e) => onChange({ max_guests: intOrNull(e.target.value) })} />
        </div>
      </div>
      <p className="-mt-2 text-xs text-gray-500">Max guests is per room or unit.</p>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label htmlFor={id("checkin")} className={labelCls}>Check-in from</label>
          <input id={id("checkin")} type="time" className={input} value={value.check_in_time ?? "14:00"}
            onChange={(e) => onChange({ check_in_time: e.target.value || "14:00" })} />
        </div>
        <div>
          <label htmlFor={id("checkout")} className={labelCls}>Check-out by</label>
          <input id={id("checkout")} type="time" className={input} value={value.check_out_time ?? "12:00"}
            onChange={(e) => onChange({ check_out_time: e.target.value || "12:00" })} />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label htmlFor={id("cleaning")} className={labelCls}>
            Cleaning fee ({symbol}) <span className="font-normal text-gray-400">(optional)</span>
          </label>
          <input id={id("cleaning")} type="number" min="0" step="0.01" inputMode="decimal" className={input}
            value={value.cleaning_fee ?? ""} onChange={(e) => onChange({ cleaning_fee: moneyOrNull(e.target.value) })} />
          <p className={hint}>Charged once per booking.</p>
        </div>
        <div>
          <label htmlFor={id("caution")} className={labelCls}>
            Caution fee ({symbol}) <span className="font-normal text-gray-400">(optional)</span>
          </label>
          <input id={id("caution")} type="number" min="0" step="0.01" inputMode="decimal" className={input}
            value={value.caution_fee ?? ""} onChange={(e) => onChange({ caution_fee: moneyOrNull(e.target.value) })} />
          <p className={hint}>Refundable deposit. Not counted as income.</p>
        </div>
      </div>

      <div>
        <label htmlFor={id("rules")} className={labelCls}>
          House rules <span className="font-normal text-gray-400">(optional)</span>
        </label>
        <textarea id={id("rules")} rows={2} maxLength={4000} className={input} placeholder="e.g. No parties. No smoking indoors."
          value={value.house_rules ?? ""} onChange={(e) => onChange({ house_rules: e.target.value || null })} />
        <p className={hint}>Guests see these before they book.</p>
      </div>

      <div className="space-y-3 rounded-lg bg-amber-50 p-3 dark:bg-amber-900/20">
        <p className="flex items-center gap-2 text-sm font-semibold text-amber-900 dark:text-amber-200">
          <Lock aria-hidden className="h-4 w-4" /> Private: only shared after payment
        </p>
        <div>
          <label htmlFor={id("address")} className={labelCls}>Address</label>
          <input id={id("address")} type="text" maxLength={300} className={input} placeholder="e.g. 12 Palm Close, Lekki Phase 1"
            value={value.stay_address ?? ""} onChange={(e) => onChange({ stay_address: e.target.value || null })} />
        </div>
        <div>
          <label htmlFor={id("directions")} className={labelCls}>Directions</label>
          <textarea id={id("directions")} rows={2} maxLength={4000} className={input} placeholder="e.g. Blue gate, 2nd floor. Call on arrival."
            value={value.stay_directions ?? ""} onChange={(e) => onChange({ stay_directions: e.target.value || null })} />
        </div>
        <p className="text-xs text-amber-900 dark:text-amber-200">
          Never shown on your store. Guests get it in their check-in message once they pay.
        </p>
      </div>
    </fieldset>
  );
}
