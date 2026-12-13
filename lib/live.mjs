// Living-dataset helpers: merging newly archived notices, deciding which notices are new, ready or pending,
// and describing the dataset's build status for the site. Pure functions, tested by lib/live.test.mjs.
// Used by scripts/fetch-notices.mjs --merge, scripts/build-events.mjs --incremental and the site pages.
import { extractListingPaths, parseNoticePage, noticeExchange, EXCHANGES, DEFAULT_BASE, DEFAULT_HEADERS } from "./notices.mjs";

/**
 * A new notice is only screened once this long has passed since archive detection (T).
 * The pipeline needs T+6h candles for the 6h return, and a notice usually comes before Upbit trading opens,
 * so CoinGecko may not show the Upbit market yet. Screening too early could exclude a real listing for good.
 */
export const SETTLE_SECONDS = 12 * 3600;
// Allow time for CoinGecko to index a newly announced market or mint.
export const MARKET_GRACE_SECONDS = 72 * 3600;

/** The daily GitHub Actions rebuild (.github/workflows/rebuild-data.yml). Keep both in step. */
export const DAILY_REBUILD_UTC = { hour: 6, minute: 17 };

/** The notice's archive URL: `source`, or the base URL plus `path` for pages that failed to parse. */
export function noticeSource(n, base = DEFAULT_BASE) {
  if (!n) return null;
  if (typeof n.source === "string" && n.source) return n.source;
  if (typeof n.path === "string" && n.path) return base + n.path;
  return null;
}

const byTime = (a, b) => (a.t || "").localeCompare(b.t || "");

/**
 * Adds fetched notices that are not already in `existing` (matched on archive URL).
 * Existing records are never changed or dropped. Never pin a failed response in the archive.
 */
export function mergeNotices(existing, fetched) {
  const known = new Set(existing.map((n) => noticeSource(n)).filter(Boolean));
  const added = [];
  for (const n of fetched) {
    const src = noticeSource(n);
    if (!src || known.has(src)) continue;
    if (n.error) continue;
    known.add(src);
    added.push(n);
  }
  // Stable sort: existing records keep their relative order.
  return { notices: [...existing, ...added].sort(byTime), added };
}

/**
 * Fetches only the archive pages not already in `existing`. Throws if the index looks broken
 * (no paths, or fewer paths than notices we already hold).
 */
export async function fetchNewNotices(existing, {
  exchange = "upbit",
  fetchImpl = fetch,
  sleepImpl = (ms) => new Promise((r) => setTimeout(r, ms)),
  base = DEFAULT_BASE,
  headers = DEFAULT_HEADERS,
} = {}) {
  const indexRes = await fetchImpl(`${base}/latest-listings/${exchange}/`, { headers });
  if (!indexRes?.ok) throw new Error(`Failed to fetch notice index: HTTP ${indexRes?.status ?? "unknown"}`);
  const paths = extractListingPaths(await indexRes.text(), exchange);
  if (paths.length === 0) throw new Error(`Notice index returned 0 ${EXCHANGES[exchange]?.name ?? exchange} listing paths`);
  if (paths.length < existing.length) {
    throw new Error(`Notice index lists ${paths.length} paths but ${existing.length} notices are already stored; refusing to trust it`);
  }
  const known = new Set(existing.map((n) => noticeSource(n, base)).filter(Boolean));
  const fetched = [];
  for (const p of paths) {
    if (known.has(base + p)) continue;
    const res = await fetchImpl(base + p, { headers });
    if (!res?.ok) throw new Error(`Failed to fetch new notice: HTTP ${res?.status ?? "unknown"}`);
    const notice = parseNoticePage(await res.text(), p, base);
    if (notice.error || notice.type !== "Spot Listing") {
      throw new Error(`New archive page did not contain a readable ${EXCHANGES[exchange]?.name ?? exchange} spot listing`);
    }
    fetched.push(notice);
    await sleepImpl(250);
  }
  return { ...mergeNotices(existing, fetched), indexPaths: paths.length };
}

/** Unix seconds after which a notice can be screened (T rounded down to the second, plus SETTLE_SECONDS). */
export function availableAfter(n, settle = SETTLE_SECONDS) {
  const T = Date.parse(n?.t);
  if (!Number.isFinite(T)) return null;
  return Math.floor(T / 1000) + settle;
}

/** Returns a predicate: has this notice already been decided (it is an event, or it is in the exclusions)? */
export function handledNotices(events, excluded) {
  const sources = new Set();
  const keys = new Set();
  const add = (symbol, t, src) => {
    if (src) sources.add(src);
    if (symbol && t) keys.add(`${String(symbol).toUpperCase()}|${t}`);
  };
  for (const e of events) add(e.symbol, e.t, e.notice_url);
  for (const x of excluded) add(x.ticker, x.t, x.source);
  return (n) => {
    const src = noticeSource(n);
    if (src && sources.has(src)) return true;
    return Boolean(n?.ticker && n?.t && keys.has(`${n.ticker.toUpperCase()}|${n.t}`));
  };
}

/** The repeat-notice rule applies per exchange: a Bithumb listing of a token Upbit listed earlier is its own event. */
export const listingKey = (n) => `${noticeExchange(n)}|${n.ticker}`;

/**
 * Plans an incremental run. Walks every notice in time order (so the repeat-ticker rule still sees earlier
 * listings) and returns a Map notice -> action:
 *   "handled" already decided in an earlier build: reuse, no API calls
 *   "drop"    new, and decided without market data (unparsed page, other notice type, repeat ticker)
 *   "pending" new, but less than SETTLE_SECONDS since detection: left for a later run
 *   "process" new and ready to screen with CoinGecko
 */
export function planIncremental(notices, isHandled, nowS, noticeType = "Spot Listing", settle = SETTLE_SECONDS) {
  const plan = new Map();
  const seen = new Set();
  for (const n of notices) {
    const spot = !n.error && Boolean(n.t) && n.type === noticeType;
    if (isHandled(n)) {
      plan.set(n, "handled");
      if (spot) seen.add(listingKey(n));
      continue;
    }
    if (!spot || seen.has(listingKey(n))) {
      plan.set(n, "drop");
      continue;
    }
    seen.add(listingKey(n));
    plan.set(n, nowS < availableAfter(n, settle) ? "pending" : "process");
  }
  return plan;
}

/**
 * A pending entry for data/snapshot.json. "waiting" means too recent to screen.
 * "retry" covers missing keys, delayed indexing and upstream failures.
 */
export function pendingRecord(n, reason, status = "waiting", settle = SETTLE_SECONDS) {
  const after = availableAfter(n, settle);
  return {
    ticker: n.ticker,
    t: n.t,
    source: noticeSource(n),
    status,
    available_after: after == null ? null : new Date(after * 1000).toISOString().replace(".000Z", "Z"),
    reason,
  };
}

/** The first daily run time strictly after `iso`, as an ISO string. */
export function nextDailyRun(iso, { hour, minute } = DAILY_REBUILD_UTC) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  const next = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), hour, minute));
  if (next.getTime() <= d.getTime()) next.setUTCDate(next.getUTCDate() + 1);
  return next.toISOString().replace(".000Z", "Z");
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "13 Dec 2026, 06:20 UTC" */
export function formatUtc(iso, { time = true } = {}) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "n/a";
  const date = `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
  if (!time) return date;
  const hh = String(d.getUTCHours()).padStart(2, "0");
  const mm = String(d.getUTCMinutes()).padStart(2, "0");
  return `${date}, ${hh}:${mm} UTC`;
}

/**
 * Records how a snapshot build was triggered so the site can distinguish scheduled rebuilds from manual builds.
 * A build counts as scheduled only when it really ran from a GitHub Actions schedule.
 * DATA_BUILD_SOURCE=manual can mark such a run as manual; it can never promote a local or dispatched run.
 */
export function buildRunInfo(mode, env = process.env) {
  const automated = env?.GITHUB_ACTIONS === "true";
  const trigger = env?.GITHUB_EVENT_NAME || "local";
  const explicit = env?.DATA_BUILD_SOURCE;
  const source = automated && trigger === "schedule" && explicit !== "manual" ? "scheduled" : "manual";
  return { mode, automated, trigger, source };
}

/**
 * Describe only the last build. A manual Actions dispatch or local run does not claim a scheduled cadence.
 * Older snapshots without `run` or `run.source` stay valid and report as manual builds.
 */
export function describeDataset(snapshot) {
  const s = snapshot || {};
  const baseline = s.baseline || null;
  const included = Array.isArray(s.included) ? s.included : [];
  const baseIncluded = new Set(Array.isArray(baseline?.included) ? baseline.included : []);
  const pending = Array.isArray(s.pending) ? s.pending : [];
  const automated = s.run?.automated === true;
  const explicitSource = s.run?.source;
  const daily =
    automated && s.run?.trigger === "schedule" && (explicitSource === "scheduled" || explicitSource == null);
  const buildSource = daily ? "scheduled" : "manual";
  const newEvents = baseline ? included.filter((slug) => !baseIncluded.has(slug)) : [];
  const newNotices = baseline ? Math.max(0, (s.notice_count ?? 0) - (baseline.notice_count ?? 0)) : 0;
  const newExcluded = baseline ? Math.max(0, (s.excluded_count ?? 0) - (baseline.excluded_count ?? 0)) : 0;
  return {
    builtAt: s.built_at ?? null,
    builtAtText: s.built_at ? formatUtc(s.built_at) : "n/a",
    automated,
    buildSource,
    screened: included.length + (s.excluded_count ?? 0),
    daily,
    nextRunText: daily && s.built_at ? formatUtc(nextDailyRun(s.built_at)) : null,
    baselineDateText: baseline?.built_at ? formatUtc(baseline.built_at, { time: false }).replace(/ \d{4}$/, "") : null,
    newNotices,
    newEvents,
    newExcluded,
    pending: pending.map((p) => ({ ...p, availableAfterText: p.available_after ? formatUtc(p.available_after) : "n/a" })),
  };
}
