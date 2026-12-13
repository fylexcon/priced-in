// CryptoListing.ws listing archive parser, validator, and fetcher (Upbit, Bithumb, Binance).
// Used by scripts/fetch-notices.mjs and tested directly via `npm test` (lib/notices.test.mjs).

export const DEFAULT_BASE = "https://cryptolisting.ws";
export const DEFAULT_HEADERS = {
  "user-agent": "Mozilla/5.0 (priced-in research script)",
};

const defaultSleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Exchanges whose spot-listing notices the study screens: archive slug, display name, CoinGecko exchange id. */
export const EXCHANGES = {
  upbit: { name: "Upbit", coingeckoId: "upbit" },
  bithumb: { name: "Bithumb", coingeckoId: "bithumb" },
  binance: { name: "Binance", coingeckoId: "binance" },
};

/** The exchange slug of a notice record. Records from before multi-exchange support carry no field and are Upbit. */
export function noticeExchange(n) {
  if (n?.exchange) return String(n.exchange).toLowerCase();
  const ref = n?.path || n?.source || "";
  const m = ref.match(/\/listings\/([a-z]+)-/);
  return m && EXCHANGES[m[1]] ? m[1] : "upbit";
}

/**
 * Extracts unique spot-listing paths for one exchange from the CryptoListing.ws index HTML.
 */
export function extractListingPaths(indexHtml, exchange = "upbit") {
  if (typeof indexHtml !== "string" || !indexHtml) return [];
  if (!EXCHANGES[exchange]) throw new Error(`Unknown exchange: ${exchange}`);
  const re = new RegExp(`href="(\\/listings\\/${exchange}-spot-listing-[^"]+)"`, "g");
  const matches = [...indexHtml.matchAll(re)].map((m) => m[1]);
  return [...new Set(matches)];
}

/**
 * Parses a single CryptoListing.ws notice HTML page into a structured archive record.
 */
export function parseNoticePage(html, pagePath, base = DEFAULT_BASE) {
  if (typeof html !== "string" || !html) {
    return { path: pagePath, error: "parse failed" };
  }
  const text = html.replace(/<[^>]+>/g, "");
  const m = text.match(
    /published a (.*?) announcement for ([A-Z0-9]+), detected by CryptoListing\.ws on (.*?) UTC/
  );
  if (!m) {
    return { path: pagePath, error: "parse failed" };
  }
  const [, type, ticker, when] = m; // e.g. "November 13, 2026 02:25:01.362262"
  const timeMatch = when.match(/\d{2}:\d{2}:\d{2}\.\d+/);
  if (!timeMatch) {
    return { path: pagePath, error: "parse failed" };
  }
  const timePart = timeMatch[0];
  const datePart = when.replace(/ \d{2}:\d{2}:.*$/, "");
  const parsedDate = new Date(`${datePart} ${timePart.slice(0, 8)} UTC`);
  if (Number.isNaN(parsedDate.getTime())) {
    return { path: pagePath, error: "parse failed" };
  }
  const iso = parsedDate.toISOString().replace(".000Z", "Z");
  const exchange = noticeExchange({ path: pagePath });
  return {
    // Upbit records keep their original shape; other exchanges are tagged.
    ...(exchange === "upbit" ? {} : { exchange }),
    ticker,
    type,
    detected_utc: `${datePart} ${timePart} UTC`,
    t: iso,
    source: base + pagePath,
  };
}

/**
 * Validates a fetched notice archive before writing to disk.
 * Throws if the index yielded 0 paths, if 0 notices parsed cleanly, or if error rate > 50% for >= 5 notices.
 */
export function validateNoticeArchive(notices, pathsCount = notices?.length ?? 0) {
  if (!Number.isFinite(pathsCount) || pathsCount === 0) {
    throw new Error("Notice archive validation failed: index returned 0 listing paths");
  }
  if (!Array.isArray(notices) || notices.length === 0) {
    throw new Error("Notice archive validation failed: empty notices list");
  }
  const validCount = notices.filter((n) => n && !n.error && typeof n.t === "string" && n.t.length > 0).length;
  const errorCount = notices.filter((n) => !n || Boolean(n.error)).length;

  if (validCount === 0) {
    throw new Error(
      `Notice archive validation failed: 0 valid notices (${errorCount} errors)`
    );
  }
  if (notices.length >= 5 && errorCount / notices.length > 0.5) {
    throw new Error(
      `Notice archive validation failed: error rate too high (${errorCount}/${notices.length})`
    );
  }
  return { total: notices.length, validCount, errorCount };
}

/**
 * Fetches and validates one exchange's spot listing archive from CryptoListing.ws.
 */
export async function fetchNotices({
  exchange = "upbit",
  fetchImpl = fetch,
  sleepImpl = defaultSleep,
  base = DEFAULT_BASE,
  headers = DEFAULT_HEADERS,
} = {}) {
  const indexRes = await fetchImpl(`${base}/latest-listings/${exchange}/`, { headers });
  if (!indexRes?.ok) {
    throw new Error(
      `Failed to fetch notice index: HTTP ${indexRes?.status ?? "unknown"}`
    );
  }
  const indexHtml = await indexRes.text();
  const paths = extractListingPaths(indexHtml, exchange);
  if (paths.length === 0) {
    throw new Error(`Notice index returned 0 ${EXCHANGES[exchange]?.name ?? exchange} listing paths`);
  }

  const notices = [];
  for (const p of paths) {
    const res = await fetchImpl(base + p, { headers });
    if (!res?.ok) {
      notices.push({ path: p, error: `http_${res?.status ?? "unknown"}` });
    } else {
      const html = await res.text();
      notices.push(parseNoticePage(html, p, base));
    }
    await sleepImpl(250);
  }

  notices.sort((a, b) => (a.t || "").localeCompare(b.t || ""));
  validateNoticeArchive(notices, paths.length);
  return notices;
}
