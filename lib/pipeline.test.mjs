import { test } from "node:test";
import assert from "node:assert/strict";
import {
  fetchCgWithRetry,
  isValidCachedPayload,
  parseCgJsonResponse,
  validateCoinDetail,
  validateCoinsList,
  validateOhlcvResponse,
  validatePoolsResponse,
  validateSearchResponse,
  validateTickersResponse,
  validateTradesPage,
} from "./pipeline.mjs";

function mockRes({ status = 200, ok = status >= 200 && status < 300, jsonBody, throwJson = false }) {
  return {
    status,
    ok,
    async json() {
      if (throwJson) throw new SyntaxError("Unexpected token < in JSON");
      return jsonBody;
    },
  };
}

test("parseCgJsonResponse classifies HTTP 500, 429, 404, non-JSON 200, and null payloads", async () => {
  const r500 = await parseCgJsonResponse(mockRes({ status: 500, jsonBody: { error: "boom" } }));
  assert.deepEqual(r500, { ok: false, error: "http_500", status: 500, retryable: true });

  const r429 = await parseCgJsonResponse(mockRes({ status: 429, jsonBody: {} }));
  assert.deepEqual(r429, { ok: false, error: "http_429", status: 429, retryable: true });

  const r404 = await parseCgJsonResponse(mockRes({ status: 404, jsonBody: {} }));
  assert.deepEqual(r404, { ok: false, error: "http_404", status: 404, retryable: false });

  const rHtml = await parseCgJsonResponse(mockRes({ status: 200, throwJson: true }));
  assert.deepEqual(rHtml, { ok: false, error: "invalid_json", status: 200, retryable: true });

  const rNull = await parseCgJsonResponse(mockRes({ status: 200, jsonBody: null }));
  assert.deepEqual(rNull, { ok: false, error: "invalid_json", status: 200, retryable: true });

  const rPrim = await parseCgJsonResponse(mockRes({ status: 200, jsonBody: "ok" }));
  assert.deepEqual(rPrim, { ok: false, error: "invalid_json", status: 200, retryable: true });

  const rOk = await parseCgJsonResponse(mockRes({ status: 200, jsonBody: { data: [] } }));
  assert.deepEqual(rOk, { ok: true, data: { data: [] }, status: 200 });
});

test("schema validators reject malformed /pools, /ohlcv, /trades/range, and coin payloads as retryable failures", () => {
  // /coins/list
  assert.equal(validateCoinsList([{ id: "solana", symbol: "sol", platforms: {} }]).ok, true);
  assert.equal(validateCoinsList([]).ok, false);
  assert.equal(validateCoinsList([{ id: "solana", symbol: "sol" }]).ok, false);
  assert.deepEqual(validateCoinsList({ status: { error_code: 429 } }), {
    ok: false,
    error: "invalid_coins_list_schema",
    retryable: true,
  });

  // /search
  assert.equal(validateSearchResponse({ coins: [] }).ok, true);
  assert.equal(validateSearchResponse({ error: "bad" }).ok, false);

  // /tickers
  assert.equal(validateTickersResponse({ tickers: [] }).ok, true);
  assert.equal(validateTickersResponse({}).ok, false);

  // /coins/:id
  assert.equal(validateCoinDetail({ id: "sanctum", categories: [], asset_platform_id: "solana" }).ok, true);
  assert.equal(validateCoinDetail({ id: "sanctum", asset_platform_id: null }).ok, true);
  assert.equal(validateCoinDetail({ error: "not found" }).ok, false);

  // /pools
  assert.equal(validatePoolsResponse({ data: [] }).ok, true);
  const badPools = validatePoolsResponse({ errors: [{ status: "503" }] });
  assert.equal(badPools.ok, false);
  assert.equal(badPools.retryable, true);

  // /ohlcv
  assert.equal(validateOhlcvResponse({ data: { attributes: { ohlcv_list: [] } } }).ok, true);
  const badOhlcv = validateOhlcvResponse({ data: { attributes: {} } });
  assert.equal(badOhlcv.ok, false);
  assert.equal(badOhlcv.retryable, true);

  // /trades/range
  assert.equal(validateTradesPage({ data: [] }).ok, true);
  const badTrades = validateTradesPage({ status: "error" });
  assert.equal(badTrades.ok, false);
  assert.equal(badTrades.retryable, true);
});

test("isValidCachedPayload rejects null, legacy __error objects, and schema mismatches", () => {
  assert.equal(isValidCachedPayload(null), false);
  assert.equal(isValidCachedPayload({ __error: 429 }), false);
  assert.equal(isValidCachedPayload({ data: "bad" }, validatePoolsResponse), false);
  assert.equal(isValidCachedPayload({ data: [] }, validatePoolsResponse), true);
});

test("fetchCgWithRetry retries transient 500 and invalid JSON before succeeding or failing cleanly", async () => {
  let attempts = 0;
  const res = await fetchCgWithRetry({
    url: "https://example.test/pools",
    headers: {},
    validate: validatePoolsResponse,
    sleepImpl: async () => {},
    fetchImpl: async () => {
      attempts++;
      if (attempts === 1) return mockRes({ status: 500, jsonBody: {} });
      if (attempts === 2) return mockRes({ status: 200, throwJson: true });
      return mockRes({ status: 200, jsonBody: { data: [{ id: "pool1" }] } });
    },
  });
  assert.equal(attempts, 3);
  assert.equal(res.ok, true);
  assert.equal(res.data.data.length, 1);

  // Persistent malformed trades payload fails as retryable instead of returning empty trades
  let badAttempts = 0;
  const failed = await fetchCgWithRetry({
    url: "https://example.test/trades",
    headers: {},
    validate: validateTradesPage,
    sleepImpl: async () => {},
    maxAttempts: 2,
    fetchImpl: async () => {
      badAttempts++;
      return mockRes({ status: 200, jsonBody: { message: "maintenance" } });
    },
  });
  assert.equal(badAttempts, 2);
  assert.equal(failed.ok, false);
  assert.equal(failed.error, "invalid_trades_schema");
  assert.equal(failed.retryable, true);
});
