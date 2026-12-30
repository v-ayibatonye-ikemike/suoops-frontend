import { isNicheKey } from "./niches";

/**
 * A niche picked before signup (e.g. /register?niche=fashion from a /for page).
 * Kept in localStorage so it survives the OTP step and a new tab, then applied
 * once the user is signed in so they skip the niche picker.
 */
export const PRESELECTED_NICHE_KEY = "suoops_preselected_niche";

function storage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

/** Saves the niche only if it is a known key. Returns whether it was saved. */
export function savePreselectedNiche(value: unknown): boolean {
  if (!isNicheKey(value)) return false;
  try {
    storage()?.setItem(PRESELECTED_NICHE_KEY, value);
    return true;
  } catch {
    return false;
  }
}

/** The saved niche, or null if none or no longer valid. */
export function readPreselectedNiche(): string | null {
  try {
    const value = storage()?.getItem(PRESELECTED_NICHE_KEY) ?? null;
    return isNicheKey(value) ? value : null;
  } catch {
    return null;
  }
}

export function clearPreselectedNiche(): void {
  try {
    storage()?.removeItem(PRESELECTED_NICHE_KEY);
  } catch {
    // non-fatal
  }
}
