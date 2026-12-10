import { clientAddress, createFormRateLimiter } from "./form-rate-limit.mjs";

const NO_STORE = { "cache-control": "no-store" };
const MAX_BYTES = 8192;
const reserve = createFormRateLimiter();

export const enabledResponse = (enabled) => Response.json({ enabled }, { headers: NO_STORE });

function error(status, message) {
  return Response.json({ ok: false, error: message }, { status, headers: NO_STORE });
}

function sameOrigin(request, env) {
  const requestUrl = new URL(request.url);
  // Next can use its bind address for request.url. Host identifies the browser's actual origin.
  const host = request.headers.get("host") ?? requestUrl.host;
  if (/[\s@/?#\\,]/.test(host)) return false;
  const protocol = env.VERCEL === "1" ? "https:" : requestUrl.protocol;
  try {
    const expected = new URL(`${protocol}//${host}`).origin;
    if (request.headers.get("origin") !== expected) return false;
    const referer = request.headers.get("referer");
    return !referer || new URL(referer).origin === expected;
  } catch {
    return false;
  }
}

async function readJson(request) {
  if (Number(request.headers.get("content-length")) > MAX_BYTES) return { tooLarge: true };
  const reader = request.body?.getReader();
  if (!reader) throw new Error("Request body missing");
  const bytes = new Uint8Array(MAX_BYTES);
  let length = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value.byteLength + length > MAX_BYTES) {
        void reader.cancel().catch(() => {});
        return { tooLarge: true };
      }
      bytes.set(value, length);
      length += value.byteLength;
    }
  } finally {
    reader.releaseLock();
  }
  return { body: JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes.subarray(0, length))) };
}

export async function handleFormPost(request, endpoint, handler, { env = process.env, limiter = reserve } = {}) {
  if (!sameOrigin(request, env)) return error(403, "Open the form on Priced In and try again.");
  const contentType = request.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
  if (contentType !== "application/json") return error(415, "Send the form as JSON.");

  let payload;
  try {
    payload = await readJson(request);
  } catch {
    return error(400, "Invalid request body.");
  }
  if (payload.tooLarge) return error(413, "Request too large.");

  const result = await handler(payload.body, {
    env,
    reserve: () => limiter(endpoint, clientAddress(request, env)),
  });
  const headers = new Headers(NO_STORE);
  if (result.retryAfter) headers.set("retry-after", String(result.retryAfter));
  return Response.json(result.body, { status: result.status, headers });
}
