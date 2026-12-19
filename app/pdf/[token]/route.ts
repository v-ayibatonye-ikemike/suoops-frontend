import { getConfig } from "@/lib/config";

export const dynamic = "force-dynamic";

const privateHeaders = {
  "Cache-Control": "private, no-store",
  "Referrer-Policy": "no-referrer",
  "X-Robots-Tag": "noindex, nofollow",
  "X-Content-Type-Options": "nosniff",
};

function unavailable(status: 404 | 503) {
  return new Response(
    status === 404
      ? "This invoice PDF link has expired or is no longer available. Ask the sender for a new copy."
      : "The invoice PDF is temporarily unavailable. Please try again.",
    { status, headers: privateHeaders },
  );
}

export async function GET(_: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!/^[A-Za-z0-9_-]{22}$/.test(token)) return unavailable(404);

  let upstream: Response;
  try {
    upstream = await fetch(`${getConfig().apiBaseUrl}/public/invoices/pdf-share/${token}`, {
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(15000),
    });
  } catch (error) {
    if (!(error instanceof TypeError || error instanceof DOMException)) throw error;
    console.error("Unable to fetch shared invoice PDF");
    return unavailable(503);
  }
  if (upstream.status === 404) return unavailable(404);
  if (!upstream.ok || upstream.headers.get("Content-Type") !== "application/pdf" || !upstream.body) {
    return unavailable(503);
  }
  return new Response(upstream.body, {
    headers: {
      ...privateHeaders,
      "Content-Type": "application/pdf",
      "Content-Disposition": upstream.headers.get("Content-Disposition") ?? "inline",
    },
  });
}
