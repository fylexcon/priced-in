// Snapshot loading, exclusion consistency, and paired aggregate statistics for Priced In.
// Shared by Next.js App Router (via lib/events.ts), scripts/build-events.mjs, and lib/snapshot.test.mjs.
import fs from "node:fs";
import path from "node:path";

function isFiniteNumber(value) {
  return typeof value === "number" && Number.isFinite(value);
}

function median(values) {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) {
    return sorted[mid];
  }
  return (sorted[mid - 1] + sorted[mid]) / 2;
}

/**
 * Computes aggregate statistics across listing events.
 * Both `medianPre1h` and `medianPost1h` are computed strictly on the same paired subset
 * (`comparableCount`: events where BOTH `pre_1h` and `post_1h` are finite numbers).
 */
export function computeStats(events) {
  const list = Array.isArray(events) ? events : [];

  const pre1hAll = [];
  const post1hAll = [];
  const pairedPre1h = [];
  const pairedPost1h = [];
  let movedMoreBefore = 0;

  for (const event of list) {
    const pre = event?.returns?.pre_1h;
    const post = event?.returns?.post_1h;
    const hasPre = isFiniteNumber(pre);
    const hasPost = isFiniteNumber(post);

    if (hasPre) pre1hAll.push(pre);
    if (hasPost) post1hAll.push(post);

    if (hasPre && hasPost) {
      pairedPre1h.push(pre);
      pairedPost1h.push(post);
      if (Math.abs(pre) > Math.abs(post)) {
        movedMoreBefore += 1;
      }
    }
  }

  const totalFirstMinuteUsd = list.reduce((sum, event) => {
    const usd = event?.first_minute?.usd;
    return sum + (isFiniteNumber(usd) ? usd : 0);
  }, 0);

  return {
    count: list.length,
    medianPre1h: median(pairedPre1h),
    medianPost1h: median(pairedPost1h),
    medianPost1hAll: median(post1hAll),
    pre1hCount: pre1hAll.length,
    post1hCount: post1hAll.length,
    movedMoreBefore,
    comparableCount: pairedPre1h.length,
    totalFirstMinuteUsd,
  };
}

/**
 * Checks whether an event matches any record in `exclusions` (either an array or `{ excluded: [...] }`).
 * Matches on `(symbol, t)` (case-insensitive symbol) or `notice_url === source`.
 */
export function isNoticeExcluded(event, exclusions) {
  if (!event || !exclusions) return false;
  const list = Array.isArray(exclusions)
    ? exclusions
    : Array.isArray(exclusions.excluded)
      ? exclusions.excluded
      : [];

  const evSymbol =
    typeof event.symbol === "string" ? event.symbol.toUpperCase() : null;
  const evT = typeof event.t === "string" ? event.t : null;
  const evUrl = typeof event.notice_url === "string" ? event.notice_url : null;

  for (const item of list) {
    if (!item || typeof item !== "object") continue;
    const exTicker =
      typeof item.ticker === "string" ? item.ticker.toUpperCase() : null;
    const exT = typeof item.t === "string" ? item.t : null;
    const exSource = typeof item.source === "string" ? item.source : null;

    if (evSymbol && evT && exTicker && exT && evSymbol === exTicker && evT === exT) {
      return true;
    }
    if (evUrl && exSource && evUrl === exSource) {
      return true;
    }
  }
  return false;
}

/**
 * Returns true only when a pipeline run is allowed to publish a complete snapshot
 * (not a partial `--only` run and zero upstream/schema failures).
 */
export function shouldPublishFullSnapshot({ only, failures }) {
  return !only && Array.isArray(failures) && failures.length === 0;
}

/**
 * Loads ONLY the events whitelisted in `snapshotPath` (must have `complete === true`
 * and an array `included`), throws if any listed event file is missing or corrupt,
 * drops any event matching `exclusionsPath`, and sorts descending by detection timestamp.
 */
export function loadSnapshotEvents(eventsDir, exclusionsPath, snapshotPath) {
  if (!fs.existsSync(snapshotPath)) {
    throw new Error(`Missing snapshot manifest: ${snapshotPath}`);
  }

  let snapshot;
  try {
    snapshot = JSON.parse(fs.readFileSync(snapshotPath, "utf8"));
  } catch (err) {
    throw new Error(`Invalid JSON in snapshot manifest ${snapshotPath}: ${err.message}`);
  }

  if (
    !snapshot ||
    typeof snapshot !== "object" ||
    snapshot.complete !== true ||
    !Array.isArray(snapshot.included)
  ) {
    throw new Error(
      `Snapshot manifest ${snapshotPath} must have complete === true and an included array`
    );
  }

  let exclusions = [];
  if (exclusionsPath && fs.existsSync(exclusionsPath)) {
    try {
      exclusions = JSON.parse(fs.readFileSync(exclusionsPath, "utf8"));
    } catch (err) {
      throw new Error(`Invalid JSON in exclusions file ${exclusionsPath}: ${err.message}`);
    }
  }

  const events = [];
  for (const slug of snapshot.included) {
    if (typeof slug !== "string" || !slug.trim()) {
      throw new Error(`Invalid slug in snapshot manifest: ${String(slug)}`);
    }
    const filePath = path.join(eventsDir, `${slug}.json`);
    if (!fs.existsSync(filePath)) {
      throw new Error(`Snapshot event file missing: ${filePath}`);
    }
    let parsed;
    try {
      parsed = JSON.parse(fs.readFileSync(filePath, "utf8"));
    } catch (err) {
      throw new Error(`Corrupt event JSON at ${filePath}: ${err.message}`);
    }
    if (!parsed || typeof parsed !== "object" || typeof parsed.slug !== "string" || typeof parsed.t !== "string") {
      throw new Error(`Invalid event structure in ${filePath}`);
    }
    if (!isNoticeExcluded(parsed, exclusions)) {
      events.push(parsed);
    }
  }

  return events.sort((a, b) => Date.parse(b.t) - Date.parse(a.t));
}
