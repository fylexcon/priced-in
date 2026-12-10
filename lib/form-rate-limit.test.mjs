import { test } from "node:test";
import assert from "node:assert/strict";
import { clientAddress, createFormRateLimiter } from "./form-rate-limit.mjs";

test("local limits separate clients and endpoints and refill after the window", async () => {
  let time = 0;
  const reserve = createFormRateLimiter({ env: {}, now: () => time });
  for (let i = 0; i < 5; i++) assert.equal(await reserve("feedback", "192.0.2.1"), 0);
  assert.equal(await reserve("feedback", "192.0.2.1"), 600);
  assert.equal(await reserve("feedback", "192.0.2.2"), 0);
  assert.equal(await reserve("subscribe", "192.0.2.1"), 0);
  time = 600 * 1000;
  assert.equal(await reserve("feedback", "192.0.2.1"), 0);
});

test("feedback's daily cap is global across visitors and only consumes allowed submissions", async () => {
  let time = 0;
  const reserve = createFormRateLimiter({ env: { FEEDBACK_DAILY_LIMIT: "6" }, now: () => time });
  for (let i = 0; i < 5; i++) assert.equal(await reserve("feedback", "192.0.2.1"), 0);
  assert.equal(await reserve("feedback", "192.0.2.1"), 600);
  assert.equal(await reserve("feedback", "192.0.2.2"), 0);
  assert.equal(await reserve("feedback", "192.0.2.3"), 86400);
  assert.equal(await reserve("subscribe", "192.0.2.3"), 0);
  time = 86400 * 1000;
  assert.equal(await reserve("feedback", "192.0.2.3"), 0);
});

test("configured Redis uses one reservation for both counters and never receives the visitor address", async () => {
  const env = {
    UPSTASH_REDIS_REST_URL: "https://redis.example.com",
    UPSTASH_REDIS_REST_TOKEN: "test-token",
    VERCEL_ENV: "production",
  };
  const calls = [];
  const fetchImpl = async (url, init) => {
    calls.push({ url, init, command: JSON.parse(init.body) });
    return Response.json({ result: calls.length === 1 ? 0 : 90 });
  };
  assert.equal(await createFormRateLimiter({ env, fetchImpl })("feedback", "192.0.2.1"), 0);
  assert.equal(await createFormRateLimiter({ env, fetchImpl })("feedback", "192.0.2.1"), 90);
  const [{ command, url, init }] = calls;
  assert.equal(url, env.UPSTASH_REDIS_REST_URL);
  assert.equal(init.headers.authorization, "Bearer test-token");
  assert.equal(command[0], "EVAL");
  assert.equal(command[2], 2);
  assert.match(command[3], /^\{priced-in:forms:production\}:feedback:[a-f0-9]{64}$/);
  assert.equal(command[3], calls[1].command[3]);
  assert.equal(command[4], "{priced-in:forms:production}:feedback:daily");
  assert.deepEqual(command.slice(5), [5, 600, 50, 86400]);
  assert.doesNotMatch(init.body, /192\.0\.2\.1/);
});

test("the Vercel Redis credential pair is accepted and Redis errors do not allow submissions", async () => {
  const env = { KV_REST_API_URL: "https://redis.example.com", KV_REST_API_TOKEN: "kv-test" };
  const reserve = createFormRateLimiter({
    env,
    fetchImpl: async (url, init) => {
      assert.equal(url, env.KV_REST_API_URL);
      assert.equal(init.headers.authorization, "Bearer kv-test");
      return Response.json({ error: "provider unavailable" });
    },
  });
  await assert.rejects(reserve("subscribe", "192.0.2.1"), /rate limiter/i);
});

test("partial Redis credentials or an insecure endpoint do not fall back to local counters", async () => {
  for (const env of [
    { UPSTASH_REDIS_REST_URL: "https://redis.example.com" },
    { KV_REST_API_URL: "http://redis.example.com", KV_REST_API_TOKEN: "kv-test" },
  ]) {
    await assert.rejects(
      createFormRateLimiter({ env, fetchImpl: () => assert.fail("invalid Redis config") })("feedback", "192.0.2.1"),
      /rate limiter/i,
    );
  }
});

test("client addresses are accepted only from Vercel's protected IP header", () => {
  const request = new Request("https://pricedin-app.vercel.app/api/feedback", {
    headers: { "x-vercel-forwarded-for": "2001:DB8::1", "x-forwarded-for": "192.0.2.1" },
  });
  assert.equal(clientAddress(request, {}), null);
  assert.equal(clientAddress(request, { VERCEL: "1" }), "2001:db8::1");
  assert.equal(clientAddress(new Request(request.url, { headers: { "x-forwarded-for": "192.0.2.1" } }), { VERCEL: "1" }), null);
});
