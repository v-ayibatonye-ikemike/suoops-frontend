/** Turns a FastAPI error body into the message to show (string detail or pydantic list). */
export function errorDetail(body: unknown): string | null {
  const detail = body && typeof body === "object" && "detail" in body ? (body as { detail: unknown }).detail : null;
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) {
    const msgs = detail.flatMap((item: unknown) =>
      item && typeof item === "object" && "msg" in item && typeof item.msg === "string" ? [item.msg.replace(/^Value error, /, "")] : [],
    );
    return msgs.length ? msgs.join(". ") : null;
  }
  return null;
}
