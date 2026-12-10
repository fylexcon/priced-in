import { test } from "node:test";
import assert from "node:assert/strict";
import {
  feedbackConfig, subscribeConfig, validateFeedback, validateSubscribe, normalizeEmail,
  buildFeedbackEmail, handleFeedback, handleSubscribe, LIMITS, DEFAULT_FROM,
} from "./feedback.mjs";

const ENV = { RESEND_API_KEY: "re_test", FEEDBACK_TO_EMAIL: "team@example.com", RESEND_AUDIENCE_ID: "aud-1234-abcd" };
const good = { rating: 4, message: "Clear chart, the 24h label confused me.", page: "/e/sanc-upbit-2026-11-13", website: "" };

/** Mocked Resend API: records calls and answers with `status`. */
function mockResend(status = 200) {
  const calls = [];
  const impl = async (url, init) => { calls.push({ url, init, body: JSON.parse(init.body) }); return { ok: status >= 200 && status < 300, status }; };
  return { calls, impl };
}

// ---- config / missing env ----

test("feedbackConfig: needs RESEND_API_KEY and a valid FEEDBACK_TO_EMAIL; from defaults", () => {
  assert.equal(feedbackConfig({}).enabled, false);
  assert.equal(feedbackConfig({ RESEND_API_KEY: "re_x" }).enabled, false);
  assert.equal(feedbackConfig({ FEEDBACK_TO_EMAIL: "a@b.co" }).enabled, false);
  assert.equal(feedbackConfig({ RESEND_API_KEY: "re_x", FEEDBACK_TO_EMAIL: "not-an-email" }).enabled, false);
  assert.deepEqual(feedbackConfig(ENV), { enabled: true, apiKey: "re_test", to: "team@example.com", from: DEFAULT_FROM });
  assert.equal(feedbackConfig({ ...ENV, FEEDBACK_FROM_EMAIL: "PI <hi@priced.in>" }).from, "PI <hi@priced.in>");
});

test("subscribeConfig: needs RESEND_API_KEY and RESEND_AUDIENCE_ID", () => {
  assert.equal(subscribeConfig({}).enabled, false);
  assert.equal(subscribeConfig({ RESEND_API_KEY: "re_x" }).enabled, false);
  assert.equal(subscribeConfig({ RESEND_AUDIENCE_ID: "aud-1234" }).enabled, false);
  assert.equal(subscribeConfig({ RESEND_API_KEY: "re_x", RESEND_AUDIENCE_ID: "bad id/../x" }).enabled, false);
  assert.equal(subscribeConfig(ENV).enabled, true);
});

test("missing env: both handlers return 503 'opens soon' and never call Resend", async () => {
  const m = mockResend();
  const f = await handleFeedback(good, { env: {}, fetchImpl: m.impl });
  const s = await handleSubscribe({ email: "a@b.co", consent: true }, { env: { RESEND_API_KEY: "re_x" }, fetchImpl: m.impl });
  assert.equal(f.status, 503); assert.equal(f.body.enabled, false);
  assert.equal(s.status, 503); assert.equal(s.body.enabled, false);
  assert.equal(m.calls.length, 0);
});

// ---- validation ----

test("validateFeedback: rating 1-5, message bounds, optional email, body shape", () => {
  assert.equal(validateFeedback(null).ok, false);
  assert.equal(validateFeedback([]).ok, false);
  for (const rating of [0, 6, 2.5, "x", undefined, true, [5]]) assert.equal(validateFeedback({ ...good, rating }).ok, false, `rating ${rating}`);
  assert.equal(validateFeedback({ ...good, rating: "5" }).ok, true);
  assert.equal(validateFeedback({ ...good, message: "  hi " }).ok, false);
  assert.equal(validateFeedback({ ...good, message: 42 }).ok, false);
  assert.equal(validateFeedback({ ...good, message: "x".repeat(LIMITS.messageMax + 1) }).ok, false);
  assert.equal(validateFeedback({ ...good, email: "nope" }).ok, false);
  assert.equal(validateFeedback({ ...good, email: "" }).value.email, null);
  assert.equal(validateFeedback({ ...good, email: " Me@Example.COM " }).value.email, "me@example.com");
  assert.equal(validateFeedback({ ...good, message: "ok\u0000\u0007\n\n\n\nbye" }).value.message, "ok\n\nbye");
  assert.equal(validateFeedback({ ...good, page: "https://evil.example/x" }).value.page, "");
  assert.equal(validateFeedback({ ...good, page: "/app?email=a@b.c" }).value.page, "");
});

test("validateSubscribe: valid email and explicit consent required", () => {
  assert.equal(validateSubscribe({ email: "a@b.co" }).ok, false); // no consent
  assert.equal(validateSubscribe({ email: "a@b.co", consent: "true" }).ok, false); // must be boolean true
  assert.equal(validateSubscribe({ email: "a b@c.co", consent: true }).ok, false);
  assert.equal(validateSubscribe({ email: "x".repeat(250) + "@b.co", consent: true }).ok, false);
  assert.deepEqual(validateSubscribe({ email: "A@B.co", consent: true }), { ok: true, value: { email: "a@b.co" } });
  assert.equal(normalizeEmail("<a@b.co>"), null);
  for (const email of ["a@b.co,b@c.co", "a@b.co;b@c.co", "a\u0000@b.co", "a..b@c.co", "a@b-.co"]) {
    assert.equal(normalizeEmail(email), null, email);
  }
});

// ---- honeypot ----

test("honeypot: both endpoints answer 200 but send nothing", async () => {
  const m = mockResend();
  assert.equal((await handleFeedback({ ...good, website: "x" }, { env: ENV, fetchImpl: m.impl })).status, 200);
  assert.equal((await handleSubscribe({ email: "a@b.co", consent: true, website: "x" }, { env: ENV, fetchImpl: m.impl })).status, 200);
  assert.equal(m.calls.length, 0);
});

// ---- rate limiting ----

test("rate limited requests are 429 with a wait on both endpoints", async () => {
  const m = mockResend();
  const deps = { env: ENV, reserve: async () => 120, fetchImpl: m.impl };
  for (const response of [
    await handleFeedback(good, deps),
    await handleSubscribe({ email: "a@b.co", consent: true }, deps),
  ]) {
    assert.equal(response.status, 429);
    assert.equal(response.retryAfter, 120);
  }
  assert.equal(m.calls.length, 0);
});

test("validation and honeypot run before quota reservation, and a failed limiter stops delivery", async () => {
  const m = mockResend();
  let reserved = 0;
  const deps = {
    env: ENV, fetchImpl: m.impl,
    reserve: async () => { reserved += 1; throw new Error("unavailable"); },
  };
  await handleFeedback({ ...good, website: "filled" }, deps);
  await handleSubscribe({ email: "bad", consent: true }, deps);
  assert.equal(reserved, 0);
  assert.equal((await handleFeedback(good, deps)).status, 503);
  assert.equal(reserved, 1);
  assert.equal(m.calls.length, 0);
});

// ---- Resend calls (mocked) ----

test("feedback: sends one plain-text email via Resend with reply_to only when given", async () => {
  const m = mockResend(200);
  const r = await handleFeedback({ ...good, email: "me@example.com" }, { env: ENV, fetchImpl: m.impl, reserve: async () => 0 });
  assert.equal(r.status, 201);
  assert.equal(m.calls.length, 1);
  const { url, init, body } = m.calls[0];
  assert.equal(url, "https://api.resend.com/emails");
  assert.equal(init.headers.authorization, "Bearer re_test");
  assert.equal(body.from, DEFAULT_FROM);
  assert.deepEqual(body.to, ["team@example.com"]);
  assert.equal(body.reply_to, "me@example.com");
  assert.match(body.text, /Rating: ★★★★☆ \(4\/5\)/);
  assert.equal(body.html, undefined, "no HTML body");
  const anon = buildFeedbackEmail({ rating: 2, message: "hello\r\nnext line", email: null, page: "" }, { from: "f", to: "t@x.co" });
  assert.equal(anon.subject, "Priced In feedback 2/5");
  assert.equal(anon.reply_to, undefined);
});

test("subscribe: creates an unsubscribed contact; a duplicate never needs updating", async () => {
  const m = mockResend(200);
  const r = await handleSubscribe({ email: "New@Example.com", consent: true }, { env: ENV, fetchImpl: m.impl });
  assert.equal(r.status, 201);
  assert.equal(m.calls[0].url, "https://api.resend.com/audiences/aud-1234-abcd/contacts");
  assert.deepEqual(m.calls[0].body, { email: "new@example.com", unsubscribed: true });
  const duplicate = mockResend(409);
  assert.equal((await handleSubscribe({ email: "a@b.co", consent: true }, { env: ENV, fetchImpl: duplicate.impl })).status, 201);
  assert.equal(duplicate.calls.length, 1);
});

test("Resend failure or network error is 502 on both endpoints; invalid input is 400 without a call", async () => {
  const down = async () => { throw new Error("down"); };
  assert.equal((await handleFeedback(good, { env: ENV, fetchImpl: mockResend(401).impl })).status, 502);
  assert.equal((await handleFeedback(good, { env: ENV, fetchImpl: down })).status, 502);
  assert.equal((await handleSubscribe({ email: "a@b.co", consent: true }, { env: ENV, fetchImpl: mockResend(500).impl })).status, 502);
  assert.equal((await handleSubscribe({ email: "a@b.co", consent: true }, { env: ENV, fetchImpl: down })).status, 502);
  const m = mockResend();
  assert.equal((await handleFeedback({ ...good, rating: 9 }, { env: ENV, fetchImpl: m.impl })).status, 400);
  assert.equal((await handleSubscribe({ email: "bad" , consent: true }, { env: ENV, fetchImpl: m.impl })).status, 400);
  assert.equal(m.calls.length, 0);
});
