import { trackStoreLinkShared, type StoreLinkShareMethod } from "@/lib/gtag-events";

/** Set once the store link has been copied or shared on this device. */
export const STORE_LINK_SHARED_KEY = "suoops_store_link_shared";
export const STORE_LINK_SHARED_EVENT = "suoops:store-link-shared";

export function readStoreLinkShared(): boolean {
  try {
    return typeof window !== "undefined" && window.localStorage.getItem(STORE_LINK_SHARED_KEY) === "true";
  } catch {
    return false;
  }
}

/** Records a copy/share of the store link for the get-paid card and analytics. */
export function markStoreLinkShared(method: StoreLinkShareMethod) {
  trackStoreLinkShared(method);
  try {
    window.localStorage.setItem(STORE_LINK_SHARED_KEY, "true");
    window.dispatchEvent(new Event(STORE_LINK_SHARED_EVENT));
  } catch {
    // non-fatal
  }
}
