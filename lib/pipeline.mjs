// Pure CoinGecko response parsers, schema validators, and cache checks for scripts/build-events.mjs.
// Tested directly via `npm test` (lib/pipeline.test.mjs).

function isPlainObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

/**
 * Parses a Fetch Response from CoinGecko into a structured result without throwing.
 * Non-2xx responses return `{ ok: false, error: "http_<status>", status, retryable }`.
 * Invalid JSON or null/non-object payloads on 2xx return `{ ok: false, error: "invalid_json", status, retryable: true }`.
 */
export async function parseCgJsonResponse(res) {
  const status = typeof res?.status === "number" ? res.status : 0;
  const ok =
    typeof res?.ok === "boolean" ? res.ok : status >= 200 && status < 300;

  if (!ok) {
    return {
      ok: false,
      error: `http_${status}`,
      status,
      retryable: status === 429 || status >= 500,
    };
  }

  let body;
  try {
    body = await res.json();
  } catch {
    return {
      ok: false,
      error: "invalid_json",
      status,
      retryable: true,
    };
  }

  if (body === null || typeof body !== "object") {
    return {
      ok: false,
      error: "invalid_json",
      status,
      retryable: true,
    };
  }

  return { ok: true, data: body, status };
}

export function validateCoinsList(body) {
  if (
    !Array.isArray(body) ||
    body.length === 0 ||
    !body.every(
      (item) =>
        isPlainObject(item) &&
        typeof item.id === "string" &&
        typeof item.symbol === "string" &&
        isPlainObject(item.platforms)
    )
  ) {
    return { ok: false, error: "invalid_coins_list_schema", retryable: true };
  }
  return { ok: true, data: body };
}

export function validateSearchResponse(body) {
  if (!isPlainObject(body) || !Array.isArray(body.coins)) {
    return { ok: false, error: "invalid_search_schema", retryable: true };
  }
  return { ok: true, data: body };
}

export function validateTickersResponse(body) {
  if (!isPlainObject(body) || !Array.isArray(body.tickers)) {
    return { ok: false, error: "invalid_tickers_schema", retryable: true };
  }
  return { ok: true, data: body };
}

export function validateCoinDetail(body) {
  if (
    !isPlainObject(body) ||
    typeof body.id !== "string" ||
    (!Array.isArray(body.categories) && !("asset_platform_id" in body))
  ) {
    return { ok: false, error: "invalid_coin_detail_schema", retryable: true };
  }
  return { ok: true, data: body };
}

export function validatePoolsResponse(body) {
  if (!isPlainObject(body) || !Array.isArray(body.data)) {
    return { ok: false, error: "invalid_pools_schema", retryable: true };
  }
  return { ok: true, data: body };
}

export function validateOhlcvResponse(body) {
  if (
    !isPlainObject(body) ||
    !isPlainObject(body.data) ||
    !isPlainObject(body.data.attributes) ||
    !Array.isArray(body.data.attributes.ohlcv_list)
  ) {
    return { ok: false, error: "invalid_ohlcv_schema", retryable: true };
  }
  return { ok: true, data: body };
}

export function validateTradesPage(body) {
  if (!isPlainObject(body) || !Array.isArray(body.data)) {
    return { ok: false, error: "invalid_trades_schema", retryable: true };
  }
  return { ok: true, data: body };
}

/**
 * Validates a cached JSON payload before reuse: rejects null, non-objects,
 * legacy `{ __error }` sentinels, and payloads failing the optional schema validator.
 */
export function isValidCachedPayload(body, validate = null) {
  if (body === null || typeof body !== "object") return false;
  if (!Array.isArray(body) && "__error" in body) return false;
  if (typeof validate === "function") {
    return validate(body).ok;
  }
  return true;
}

/**
 * Performs a CoinGecko JSON request with retry on network errors, 429/5xx, invalid JSON,
 * and schema validation failures. Returns `{ ok: true, data }` or `{ ok: false, error, retryable }`.
 */
export async function fetchCgWithRetry({
  url,
  headers,
  validate = null,
  fetchImpl = fetch,
  sleepImpl = (ms) => new Promise((r) => setTimeout(r, ms)),
  maxAttempts = 3,
  onCall = null,
}) {
  let lastResult = { ok: false, error: "network_error", status: 0, retryable: true };

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    if (attempt > 0) {
      await sleepImpl(2000 * attempt);
    }

    let res;
    try {
      res = await fetchImpl(url, { headers });
      if (typeof onCall === "function") onCall();
    } catch {
      lastResult = { ok: false, error: "network_error", status: 0, retryable: true };
      continue;
    }

    const parsed = await parseCgJsonResponse(res);
    if (!parsed.ok) {
      lastResult = parsed;
      if (parsed.retryable && attempt + 1 < maxAttempts) continue;
      return parsed;
    }

    if (typeof validate === "function") {
      const checked = validate(parsed.data);
      if (!checked.ok) {
        lastResult = { ...checked, status: parsed.status };
        if (checked.retryable && attempt + 1 < maxAttempts) continue;
        return lastResult;
      }
      return { ok: true, data: checked.data, status: parsed.status };
    }

    return { ok: true, data: parsed.data, status: parsed.status };
  }

  return lastResult;
}
