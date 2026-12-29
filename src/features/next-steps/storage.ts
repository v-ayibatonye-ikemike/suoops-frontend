import { emptyState, type NextStepState } from "./select";

const KEY = (userId: number | string) => `suoops:next-steps:${userId}`;

// The retired "Did you know?" tips stored what users had already seen; keep those choices.
const LEGACY_TIPS_SEEN = "feature-tips-v3-seen";
const LEGACY_TIPS_HIDDEN = "feature-tips-v3-dismissed";
const LEGACY_TIP_IDS: Record<string, string> = {
  "expense-habit": "record-expenses",
  "expense-whatsapp": "expense-on-whatsapp",
  storefront: "open-store",
  "buyer-protection-delivery": "buyer-protection-delivery",
  inventory: "track-stock",
  "invoice-verification": "branded-invoices",
  analytics: "see-insights",
  "tax-report": "tax-report",
  "whatsapp-report": "whatsapp-report",
  team: "invite-team",
  currency: "whatsapp-currency",
};

function storage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

function legacyState(store: Storage): NextStepState {
  const state = emptyState();
  try {
    const hiddenAll = store.getItem(LEGACY_TIPS_HIDDEN) === "true";
    const seen: unknown = JSON.parse(store.getItem(LEGACY_TIPS_SEEN) || "[]");
    const ids = hiddenAll ? Object.keys(LEGACY_TIP_IDS) : Array.isArray(seen) ? seen : [];
    for (const legacy of ids) {
      const id = LEGACY_TIP_IDS[String(legacy)];
      if (id) state.dismissed[id] = true;
    }
  } catch {
    // Ignore malformed legacy values.
  }
  return state;
}

export function loadState(userId: number | string): NextStepState {
  const store = storage();
  if (!store) return emptyState();
  try {
    const raw = store.getItem(KEY(userId));
    if (!raw) return legacyState(store);
    return { ...emptyState(), ...(JSON.parse(raw) as Partial<NextStepState>) };
  } catch {
    return emptyState();
  }
}

export function saveState(userId: number | string, state: NextStepState): void {
  try {
    storage()?.setItem(KEY(userId), JSON.stringify(state));
  } catch {
    // Storage full or blocked (private mode): suggestions still work for this visit.
  }
}
