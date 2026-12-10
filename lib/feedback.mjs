// Feedback and "get updates" signup, delivered through the Resend REST API (https://resend.com/docs/api-reference).
// Pure apart from the injected fetch, so both handlers are unit tested in lib/feedback.test.mjs with the API mocked.
// Server-only env vars: RESEND_API_KEY, FEEDBACK_TO_EMAIL, FEEDBACK_FROM_EMAIL (optional), RESEND_AUDIENCE_ID.
// Privacy: an email address is optional for feedback (used only as reply-to) and is the only field for signup.
// These handlers receive a rate-limit callback and never handle visitor addresses.

export const RESEND_API = "https://api.resend.com";
export const DEFAULT_FROM = "Priced In <onboarding@resend.dev>";
export const LIMITS = { messageMin: 3, messageMax: 2000, pageMax: 200, emailMax: 254 };
const EMAIL_RE = /^[\w!#$%&'*+/=?^`{|}~-]+(?:\.[\w!#$%&'*+/=?^`{|}~-]+)*@(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])$/i;

const clean = (v) => (typeof v === "string" ? v.trim() : "");
const isEmail = (value) => value.length <= LIMITS.emailMax &&
  value.indexOf("@") <= 64 && EMAIL_RE.test(value);

/** Feedback needs a key and a destination inbox. */
export function feedbackConfig(env = process.env) {
  const apiKey = clean(env.RESEND_API_KEY);
  const to = clean(env.FEEDBACK_TO_EMAIL);
  if (!apiKey || !isEmail(to)) return { enabled: false };
  return { enabled: true, apiKey, to, from: clean(env.FEEDBACK_FROM_EMAIL) || DEFAULT_FROM };
}

/** Signup needs a key and an audience. */
export function subscribeConfig(env = process.env) {
  const apiKey = clean(env.RESEND_API_KEY);
  const audienceId = clean(env.RESEND_AUDIENCE_ID);
  if (!apiKey || !/^[A-Za-z0-9-]{6,64}$/.test(audienceId)) return { enabled: false };
  return { enabled: true, apiKey, audienceId };
}

export function normalizeEmail(v) {
  const e = clean(v).toLowerCase();
  return isEmail(e) ? e : null;
}

const isSpam = (body) => typeof body?.website === "string" && body.website.trim() !== "";
const isObject = (b) => b && typeof b === "object" && !Array.isArray(b);

/** Returns { ok:true, value } | { ok:true, spam:true } | { ok:false, status, error }. */
export function validateFeedback(body) {
  if (!isObject(body)) return { ok: false, status: 400, error: "Invalid request body." };
  if (isSpam(body)) return { ok: true, spam: true };
  const rating = typeof body.rating === "string" && /^[1-5]$/.test(body.rating) ? Number(body.rating) : body.rating;
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) return { ok: false, status: 400, error: "Choose a rating from 1 to 5." };
  if (typeof body.message !== "string") return { ok: false, status: 400, error: "Write a short message." };
  const message = body.message.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").replace(/\n{3,}/g, "\n\n").trim();
  if (message.length < LIMITS.messageMin) return { ok: false, status: 400, error: `Write at least ${LIMITS.messageMin} characters.` };
  if (message.length > LIMITS.messageMax) return { ok: false, status: 400, error: `Keep it under ${LIMITS.messageMax} characters.` };
  let email = null;
  if (body.email != null && (typeof body.email !== "string" || body.email.trim())) {
    email = normalizeEmail(body.email);
    if (!email) return { ok: false, status: 400, error: "That email address doesn't look right. Leave it empty if you don't need a reply." };
  }
  let page = clean(body.page);
  page = /^\/[A-Za-z0-9/_\-.]*$/.test(page) ? page.slice(0, LIMITS.pageMax) : "";
  return { ok: true, value: { rating, message, email, page } };
}

export function validateSubscribe(body) {
  if (!isObject(body)) return { ok: false, status: 400, error: "Invalid request body." };
  if (isSpam(body)) return { ok: true, spam: true };
  const email = normalizeEmail(body.email);
  if (!email) return { ok: false, status: 400, error: "Enter a valid email address." };
  if (body.consent !== true) return { ok: false, status: 400, error: "Please confirm you want product update emails." };
  return { ok: true, value: { email } };
}

/** Plain-text email for one feedback message (no HTML, so nothing in the message can render). */
export function buildFeedbackEmail({ rating, message, email, page }, { from, to }) {
  const stars = "★".repeat(rating) + "☆".repeat(5 - rating);
  const payload = {
    from,
    to: [to],
    subject: `Priced In feedback ${rating}/5`,
    text: [`Rating: ${stars} (${rating}/5)`, `Page: ${page || "not given"}`, `Reply-to: ${email || "not given"}`, "", message].join("\n"),
  };
  if (email) payload.reply_to = email;
  return payload;
}

const SEND_ERROR = "Could not send right now. Please try again later.";

async function callResend(fetchImpl, apiKey, path, payload) {
  try {
    const res = await fetchImpl(RESEND_API + path, {
      method: "POST",
      headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json", "user-agent": "priced-in" },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(6000),
    });
    return { ok: res.ok, status: res.status };
  } catch {
    return { ok: false, status: 0 };
  }
}

async function checkLimit(reserve) {
  if (!reserve) return null;
  try {
    const retryAfter = await reserve();
    if (retryAfter > 0) {
      return { status: 429, retryAfter, body: { ok: false, error: "Too many submissions. Please wait before trying again." } };
    }
    return null;
  } catch {
    return { status: 503, body: { ok: false, error: SEND_ERROR } };
  }
}

export async function handleFeedback(rawBody, { env = process.env, reserve, fetchImpl = fetch } = {}) {
  const cfg = feedbackConfig(env);
  if (!cfg.enabled) return { status: 503, body: { ok: false, enabled: false, error: "Feedback opens soon." } };
  const v = validateFeedback(rawBody);
  if (!v.ok) return { status: v.status, body: { ok: false, error: v.error } };
  if (v.spam) return { status: 200, body: { ok: true } };
  const limited = await checkLimit(reserve);
  if (limited) return limited;
  const r = await callResend(fetchImpl, cfg.apiKey, "/emails", buildFeedbackEmail(v.value, cfg));
  return r.ok ? { status: 201, body: { ok: true } } : { status: 502, body: { ok: false, error: SEND_ERROR } };
}

/** Creates a pending contact. A duplicate needs no update. */
export async function handleSubscribe(rawBody, { env = process.env, reserve, fetchImpl = fetch } = {}) {
  const cfg = subscribeConfig(env);
  if (!cfg.enabled) return { status: 503, body: { ok: false, enabled: false, error: "Updates sign-up opens soon." } };
  const v = validateSubscribe(rawBody);
  if (!v.ok) return { status: v.status, body: { ok: false, error: v.error } };
  if (v.spam) return { status: 200, body: { ok: true } };
  const limited = await checkLimit(reserve);
  if (limited) return limited;
  const r = await callResend(fetchImpl, cfg.apiKey, `/audiences/${encodeURIComponent(cfg.audienceId)}/contacts`, {
    email: v.value.email,
    unsubscribed: true,
  });
  if (r.ok || r.status === 409) return { status: 201, body: { ok: true } };
  return { status: 502, body: { ok: false, error: SEND_ERROR } };
}
