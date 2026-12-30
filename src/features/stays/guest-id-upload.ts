import { errorDetail } from "./api-errors";
import type { IdCheck } from "./types";

/** Guest: upload an ID from the tracking page. Only the booking's own tracking token works. */
export async function uploadGuestId(apiBaseUrl: string, token: string, file: File) {
  const form = new FormData();
  form.append("file", file);
  const res = await fetch(`${apiBaseUrl}/public/stays/bookings/${encodeURIComponent(token)}/guest-id`, {
    method: "POST",
    body: form,
  });
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new Error(errorDetail(body) ?? "Could not upload your ID. Please try again.");
  return (body as { id_check: IdCheck }).id_check;
}
