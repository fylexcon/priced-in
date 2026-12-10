import { LIMITS } from "@/lib/feedback.mjs";

type Handler = (body: unknown, deps: { clientKey: string | null; allow: (k: string | null | undefined) => boolean }) => Promise<{ status: number; body: unknown }>;

const NO_STORE = { "cache-control": "no-store" };

/** Shared POST plumbing for the form endpoints: size cap, JSON parse, client key for the rate limiter. */
export async function handleFormPost(request: Request, handler: Handler, allow: (k: string | null | undefined) => boolean) {
  const length = Number(request.headers.get("content-length") || 0);
  if (length > LIMITS.messageMax * 4 + 1024) return Response.json({ ok: false, error: "Request too large." }, { status: 413, headers: NO_STORE });
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ ok: false, error: "Invalid request body." }, { status: 400, headers: NO_STORE });
  }
  // First x-forwarded-for hop is the client on Vercel; used only as an in-memory, hashed rate-limit key.
  const clientKey = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || request.headers.get("x-real-ip");
  const result = await handler(body, { clientKey, allow });
  return Response.json(result.body, { status: result.status, headers: NO_STORE });
}

export const enabledResponse = (enabled: boolean) => Response.json({ enabled }, { headers: NO_STORE });
