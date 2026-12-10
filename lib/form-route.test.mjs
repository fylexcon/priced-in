import { test } from "node:test";
import assert from "node:assert/strict";
import { handleFormPost } from "./form-route.mjs";

const origin = "https://pricedin-app.vercel.app";
const ok = async () => ({ status: 201, body: { ok: true } });

function request(headers = {}, body = '{"rating":5}', url = origin) {
  return new Request(`${url}/api/feedback`, {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body,
    duplex: "half",
  });
}

test("POST requires exact same origin and a same-origin referrer if present", async () => {
  for (const headers of [
    {}, { origin: "null" }, { origin: "https://unrelated.example" },
    { origin, referer: "https://unrelated.example/page" },
  ]) {
    const response = await handleFormPost(request(headers), "feedback", ok, { env: {} });
    assert.equal(response.status, 403);
  }
  const response = await handleFormPost(request({ origin, referer: origin + "/app" }), "feedback", ok, { env: {} });
  assert.equal(response.status, 201);
});

test("Vercel uses the actual public hostname for same-origin requests", async () => {
  const host = "longtail-analytics.vercel.app";
  const response = await handleFormPost(
    request({ host, origin: `https://${host}` }, "{}", "http://localhost:8080"),
    "feedback", ok, { env: { VERCEL: "1" } },
  );
  assert.equal(response.status, 201);
});

test("local aliases work when Next uses a different hostname in the request URL", async () => {
  const host = "127.0.0.1:8080";
  const response = await handleFormPost(
    request({ host, origin: `http://${host}` }, "{}", "http://localhost:8080"),
    "feedback", ok, { env: {} },
  );
  assert.equal(response.status, 201);
});

test("POST rejects unsupported media, malformed JSON and excessive bytes before calling the handler", async () => {
  const handler = () => assert.fail("rejected input must never reach a handler");
  const stream = new ReadableStream({
    start(controller) {
      controller.enqueue(new Uint8Array(6000));
      controller.enqueue(new Uint8Array(2200));
      controller.close();
    },
  });
  for (const [input, status] of [
    [request({ origin, "content-type": "text/plain" }), 415],
    [request({ origin }, "{"), 400],
    [request({ origin, "content-length": "8193" }), 413],
    [request({ origin }, stream), 413],
  ]) {
    const response = await handleFormPost(input, "feedback", handler, { env: {} });
    assert.equal(response.status, status);
  }
});

test("POST forwards the retry wait and leaves form responses uncached", async () => {
  const response = await handleFormPost(request({ origin }), "subscribe",
    async (body, { reserve }) => {
      assert.deepEqual(body, { rating: 5 });
      return { status: 429, retryAfter: await reserve(), body: { ok: false } };
    },
    {
      env: {},
      limiter: async (endpoint) => {
        assert.equal(endpoint, "subscribe");
        return 63;
      },
    },
  );
  assert.equal(response.headers.get("retry-after"), "63");
  assert.equal(response.headers.get("cache-control"), "no-store");
});
