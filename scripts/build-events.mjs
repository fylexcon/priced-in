// Priced In data pipeline (M1b).
// Input:  data/notices.<exchange>.json for each exchange in EXCHANGES that has a file (from scripts/fetch-notices.mjs)
// Output: data/events/<slug>.json for every kept event, data/exclusions.json with a reason for each dropped notice,
//         and data/snapshot.json manifest. Incremental runs can publish notices as pending.
// Full rebuilds cache raw API responses in data/cache/ (gitignored).
// Usage: node scripts/build-events.mjs [--only=SANC,CARDS] [--refresh]
//        node scripts/build-events.mjs --incremental [--merge]
//   --merge stages newly fetched notices in memory until the incremental run can publish them.
//   --incremental keeps every event and exclusion already published, screens only notices not decided yet,
//   holds back notices detected less than SETTLE_SECONDS ago (listed as pending in data/snapshot.json), and
//   needs no API key when nothing is ready. This is what the daily workflow runs (npm run update).
// The CoinGecko key is read from .env (or the environment) and never printed.
import {
  readFileSync,
  writeFileSync,
  mkdirSync,
  existsSync,
  readdirSync,
  unlinkSync,
} from "node:fs";
import { createHash } from "node:crypto";
import { eventReturns, splitTrades } from "../lib/returns.mjs";
import { fileURLToPath } from "node:url";
import { EXCHANGES, noticeExchange } from "../lib/notices.mjs";
import {
  isNoticeExcluded,
  shouldPublishFullSnapshot,
  loadSnapshotEvents,
} from "../lib/snapshot.mjs";
import {
  SETTLE_SECONDS,
  MARKET_GRACE_SECONDS,
  availableAfter,
  buildRunInfo,
  fetchNewNotices,
  handledNotices,
  listingKey,
  planIncremental,
  pendingRecord,
} from "../lib/live.mjs";
import {
  fetchCgWithRetry,
  isValidCachedPayload,
  validateCoinsList,
  validateSearchResponse,
  validateTickersResponse,
  validateCoinDetail,
  validatePoolsResponse,
  validateOhlcvResponse,
  validateTradesPage,
} from "../lib/pipeline.mjs";

const root = new URL("../", import.meta.url);
const env = existsSync(new URL(".env", root))
  ? Object.fromEntries(
      readFileSync(new URL(".env", root), "utf8")
        .split(/\r?\n/)
        .filter((l) => l.includes("=") && !l.startsWith("#"))
        .map((l) => [
          l.slice(0, l.indexOf("=")).trim(),
          l.slice(l.indexOf("=") + 1).trim().replace(/^["']|["']$/g, ""),
        ])
    )
  : {};
const KEY = process.env.COINGECKO_API_KEY || env.COINGECKO_API_KEY;
const args = Object.fromEntries(
  process.argv.slice(2).map((a) => a.replace(/^--/, "").split("="))
);
const ONLY = args.only ? new Set(args.only.split(",")) : null;
const INCREMENTAL = "incremental" in args;
if (INCREMENTAL && ONLY) throw new Error("--incremental and --only cannot be combined");
if ("merge" in args && !INCREMENTAL) throw new Error("--merge requires --incremental");
const PENDING_REASON = `waiting until ${SETTLE_SECONDS / 3600}h after archive detection to check market and return data`;
/** Who ran this build; the site only claims a daily cadence for scheduled rebuilds. */
const runInfo = (mode) => buildRunInfo(mode);

// Fixed rules, set before looking at results.
const RULES = {
  exchange: "Upbit", // the first exchange studied; events from other exchanges carry their own `exchange`
  exchanges: Object.values(EXCHANGES).map((e) => e.name),
  notice_type: "Spot Listing",
  min_pre24h_pool_volume_usd: 1000, // the chosen Solana pool must have traded at least this much in [T-24h, T)
  pre_window_s: 3600,
  stable_categories: ["Stablecoins", "USD Stablecoin", "Fiat-backed Stablecoin"],
};

const CG = "https://pro-api.coingecko.com/api/v3";
if (!INCREMENTAL) {
  mkdirSync(new URL("data/cache/", root), { recursive: true });
  mkdirSync(new URL("data/events/", root), { recursive: true });
}
let calls = 0,
  cached = 0;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// A retry must see newly indexed mints and markets, even on a machine with a full-build cache.
async function cg(apiPath, { cache = !INCREMENTAL, validate = null } = {}) {
  const f = new URL(
    `data/cache/${createHash("sha1").update(apiPath).digest("hex")}.json`,
    root
  );
  if (!KEY) throw new Error("Set COINGECKO_API_KEY in .env or the environment");
  if (cache && !args.refresh && existsSync(f)) {
    try {
      const parsed = JSON.parse(readFileSync(f, "utf8"));
      if (isValidCachedPayload(parsed, validate)) {
        cached++;
        return { ok: true, data: parsed };
      }
    } catch {
      // Ignore corrupt cache file and re-fetch.
    }
  }

  const result = await fetchCgWithRetry({
    url: CG + apiPath,
    headers: { "x-cg-pro-api-key": KEY, accept: "application/json" },
    validate,
    sleepImpl: sleep,
    maxAttempts: 3,
    onCall: () => {
      calls++;
    },
  });

  if (result.ok && cache) {
    writeFileSync(f, JSON.stringify(result.data));
  }
  return result;
}

// Solana RPC, used only here at build time (the live site makes no RPC calls). Public endpoint by default.
const RPC =
  process.env.SOLANA_RPC_URL ||
  env.SOLANA_RPC_URL ||
  "https://api.mainnet-beta.solana.com";
let rpcCalls = 0,
  rpcFails = 0;
/** getTransaction with retries + exponential backoff; successful results are cached in data/cache/. */
async function rpcTx(sig) {
  const f = new URL(
    `data/cache/rpc-${createHash("sha1").update(sig).digest("hex")}.json`,
    root
  );
  if (!INCREMENTAL && existsSync(f)) return JSON.parse(readFileSync(f, "utf8"));
  for (let attempt = 0; attempt < 5; attempt++) {
    if (attempt) await sleep(1000 * 2 ** attempt);
    try {
      rpcCalls++;
      const res = await fetch(RPC, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: 1,
          method: "getTransaction",
          params: [
            sig,
            {
              encoding: "json",
              maxSupportedTransactionVersion: 1,
              commitment: "finalized",
            },
          ],
        }),
      });
      if (!res.ok) continue; // 429 / 5xx: back off
      const j = await res.json();
      if (j.error) {
        // -32005/-32007/-32009/-32011-type node errors are transient; a request the node rejects as invalid is not
        if (j.error.code === -32602 || j.error.code === -32015) {
          rpcFails++;
          return {
            error: `rpc ${j.error.code}`,
          };
        }
        continue;
      }
      if (!j.result) return null; // not found
      const r = j.result;
      const out = {
        slot: r.slot,
        block_time: r.blockTime,
        ok: r.meta?.err == null,
        signer: r.transaction?.message?.accountKeys?.[0] ?? null,
      };
      if (!INCREMENTAL) writeFileSync(f, JSON.stringify(out));
      await sleep(250);
      return out;
    } catch {
      /* network reset: back off */
    }
  }
  rpcFails++;
  return { error: "rpc unavailable after retries" };
}

const failures = [];
const recordFailure = (ticker, step, res) => {
  failures.push({
    ticker,
    step,
    error: res.error,
    retryable: Boolean(res.retryable),
  });
};

// Every exchange with a notices file is screened by the same rules. Upbit's file is required.
const noticeFiles = Object.keys(EXCHANGES)
  .map((ex) => ({ ex, url: new URL(`data/notices.${ex}.json`, root) }))
  .filter(({ ex, url }) => ex === "upbit" || existsSync(url));
const notices = [];
const added = [];
const changedFiles = [];
for (const { ex, url } of noticeFiles) {
  const stored = JSON.parse(readFileSync(url, "utf8"));
  const merged = "merge" in args
    ? await fetchNewNotices(stored, { exchange: ex })
    : { notices: stored, added: [] };
  if (merged.added.length) changedFiles.push({ url, notices: merged.notices });
  notices.push(...merged.notices);
  added.push(...merged.added);
}
notices.sort((a, b) => (a.t || "").localeCompare(b.t || ""));
const nowS = Date.now() / 1000;
const snapshotPath = new URL("data/snapshot.json", root);
const exclusionsPath = new URL("data/exclusions.json", root);
const prevSnapshot = existsSync(snapshotPath)
  ? JSON.parse(readFileSync(snapshotPath, "utf8"))
  : null;

// Incremental: decide up front which notices are already published, new and ready, or still pending.
let plan = null;
let prevExclusions = null;
const pending = [];
if (INCREMENTAL) {
  if (!prevSnapshot) throw new Error("--incremental needs an existing data/snapshot.json");
  prevExclusions = JSON.parse(readFileSync(exclusionsPath, "utf8"));
  const prevEvents = loadSnapshotEvents(
    fileURLToPath(new URL("data/events/", root)),
    fileURLToPath(exclusionsPath),
    fileURLToPath(snapshotPath)
  );
  if (prevEvents.length !== prevSnapshot.included.length ||
      prevExclusions.excluded.length !== prevSnapshot.excluded_count ||
      notices.length < prevSnapshot.notice_count) {
    throw new Error("Published data and data/snapshot.json disagree; refusing to update");
  }
  plan = planIncremental(
    notices,
    handledNotices(prevEvents, prevExclusions.excluded),
    nowS,
    RULES.notice_type
  );
  if (!KEY) {
    // No key (e.g. the repository secret is not set yet): ready notices stay pending instead of failing the run.
    for (const [n, a] of plan) if (a === "process") plan.set(n, "no_key");
    if ([...plan.values()].includes("no_key")) {
      console.log("::warning::COINGECKO_API_KEY is not set; ready notices are left pending");
    }
  }
  const counts = {};
  for (const a of plan.values()) counts[a] = (counts[a] ?? 0) + 1;
  console.log("incremental plan:", counts);
}
const needsCg = !plan || [...plan.values()].includes("process");

// 1. Symbol -> Solana coins, from one /coins/list call (skipped when an incremental run has nothing ready).
const listRes = needsCg
  ? await cg("/coins/list?include_platform=true", {
      validate: validateCoinsList,
    })
  : { ok: true, data: [] };
if (!listRes.ok) {
  recordFailure(null, "coins_list", listRes);
  console.error("Fatal CoinGecko /coins/list failure:", listRes);
  process.exitCode = 1;
} else {
  const solBySymbol = new Map();
  for (const c of listRes.data) {
    if (!c.platforms?.solana) continue;
    const s = c.symbol.toUpperCase();
    if (!solBySymbol.has(s)) solBySymbol.set(s, []);
    solBySymbol.get(s).push(c);
  }

  const seen = new Set();
  const kept = [];
  const keptEvents = [];
  const excluded = [];
  const drop = (n, reason, extra = {}) =>
    excluded.push({
      ...(noticeExchange(n) === "upbit" ? {} : { exchange: EXCHANGES[noticeExchange(n)].name }),
      ticker:
        n.ticker ||
        (n.path?.match(/spot-listing-([a-z0-9]+)-\d{4}/)?.[1] ?? "").toUpperCase() ||
        null,
      t: n.t,
      source: n.source || (n.path ? "https://cryptolisting.ws" + n.path : null),
      reason,
      ...extra,
    });

  const missingMarket = (n, reason, extra) => {
    if (INCREMENTAL && nowS < availableAfter(n, MARKET_GRACE_SECONDS)) {
      pending.push(pendingRecord(n, `${reason}. Retrying until a match or a check at least ${MARKET_GRACE_SECONDS / 3600}h after detection.`, "retry"));
    } else {
      drop(n, reason, extra);
    }
  };

  for (const n of notices) {
    const action = plan?.get(n);
    if (action === "handled") {
      // Decided in an earlier build: reuse it, but remember the ticker for the repeat-notice rule.
      if (!n.error && n.t && n.type === RULES.notice_type) seen.add(listingKey(n));
      continue;
    }
    if (n.error || !n.t) {
      drop(n, "could not parse notice page");
      continue;
    }
    if (n.type !== RULES.notice_type) {
      drop(n, `not a ${RULES.notice_type} notice (${n.type})`);
      continue;
    }
    if (ONLY && !ONLY.has(n.ticker)) continue;
    if (seen.has(listingKey(n))) {
      drop(
        n,
        "repeat notice for a ticker already listed earlier (new market only)"
      );
      continue;
    }
    seen.add(listingKey(n));
    const ex = EXCHANGES[noticeExchange(n)];
    if (action === "pending") {
      pending.push(pendingRecord(n, PENDING_REASON));
      continue;
    }
    if (action === "no_key") {
      pending.push(
        pendingRecord(n, "COINGECKO_API_KEY is not set; screened at the first rebuild after it is added", "retry")
      );
      continue;
    }

    // Upbit sometimes suffixes tickers (MEME2, UP2, META2) when the symbol is taken.
    const sym = n.ticker.replace(/2$/, "");
    const cands = solBySymbol.get(n.ticker) || solBySymbol.get(sym) || [];
    if (!cands.length) {
      missingMarket(n, "no CoinGecko coin with this symbol has a Solana mint");
      continue;
    }
    let order = cands,
      ambiguous = cands.length > 1;
    if (ambiguous) {
      // Try candidates in /search rank order (unranked ones last); record the ambiguity.
      const sRes = await cg(`/search?query=${encodeURIComponent(sym)}`, {
        validate: validateSearchResponse,
      });
      if (!sRes.ok) {
        recordFailure(listingKey(n), "search", sRes);
        continue;
      }
      const rank = new Map(sRes.data.coins.map((c, i) => [c.id, i]));
      order = [...cands].sort(
        (a, b) => (rank.get(a.id) ?? 1e9) - (rank.get(b.id) ?? 1e9)
      );
    }
    // The CoinGecko coin must actually trade on the listing exchange, or the Solana mint belongs to a different token with the same ticker.
    let coinRef = null;
    let tickersFailed = false;
    for (const c of order) {
      const upbitRes = await cg(
        `/coins/${c.id}/tickers?exchange_ids=${ex.coingeckoId}&page=1`,
        { validate: validateTickersResponse }
      );
      if (!upbitRes.ok) {
        recordFailure(listingKey(n), "tickers", upbitRes);
        tickersFailed = true;
        break;
      }
      if (upbitRes.data.tickers.length) {
        coinRef = c;
        break;
      }
    }
    if (tickersFailed) continue;
    if (!coinRef) {
      missingMarket(
        n,
        `symbol matches a Solana coin, but CoinGecko shows no ${ex.name} market for it (likely a different token)`,
        { coin_ids: order.map((c) => c.id) }
      );
      continue;
    }

    const coinRes = await cg(
      `/coins/${coinRef.id}?localization=false&tickers=false&market_data=false&community_data=false&developer_data=false`,
      { validate: validateCoinDetail }
    );
    if (!coinRes.ok) {
      recordFailure(listingKey(n), "coin_detail", coinRes);
      continue;
    }
    const coin = coinRes.data;
    if (
      (coin.categories || []).some((c) => RULES.stable_categories.includes(c))
    ) {
      drop(n, "stablecoin", { coin_id: coinRef.id });
      continue;
    }
    const mint = coinRef.platforms.solana;
    const nativeChain = coin.asset_platform_id ?? null; // null = own chain
    const bridged = nativeChain !== "solana";
    // n.t carries microseconds; Date.parse keeps milliseconds. T0 = the whole block second containing the notice.
    const T = Date.parse(n.t) / 1000;
    const T0 = Math.floor(T);

    // 2. Pool rule: among the token's top 3 Solana pools, the most USD volume in the completed hourly candles
    //    inside [T-24h, T) (the partial hour containing T is left out, for every pool alike).
    const poolsRes = await cg(
      `/onchain/networks/solana/tokens/${mint}/pools?page=1`,
      { validate: validatePoolsResponse }
    );
    if (!poolsRes.ok) {
      recordFailure(listingKey(n), "pools", poolsRes);
      continue;
    }
    const poolCands = [];
    let poolOhlcvFailed = false;
    for (const p of poolsRes.data.data.slice(0, 3)) {
      const a = p?.attributes?.address;
      if (!a) {
        recordFailure(listingKey(n), "pools", {
          error: "invalid_pool_entry",
          retryable: true,
        });
        poolOhlcvFailed = true;
        break;
      }
      const hRes = await cg(
        `/onchain/networks/solana/pools/${a}/ohlcv/hour?aggregate=1&before_timestamp=${T0}&limit=25&currency=usd&token=${mint}`,
        { validate: validateOhlcvResponse }
      );
      if (!hRes.ok) {
        recordFailure(listingKey(n), "pool_ohlcv_hour", hRes);
        poolOhlcvFailed = true;
        break;
      }
      const vol = hRes.data.data.attributes.ohlcv_list
        .filter(([ts]) => ts >= T0 - 86400 && ts + 3600 <= T0)
        .reduce((s, k) => s + Number(k[5] || 0), 0);
      poolCands.push({
        address: a,
        name: p.attributes.name,
        dex: p.relationships?.dex?.data?.id,
        pre24h_volume_usd: Math.round(vol),
      });
    }
    if (poolOhlcvFailed) continue;

    poolCands.sort((a, b) => b.pre24h_volume_usd - a.pre24h_volume_usd);
    const pool = poolCands[0];
    if (!pool) {
      drop(n, "no Solana pool on CoinGecko", { coin_id: coinRef.id, mint });
      continue;
    }
    if (pool.pre24h_volume_usd < RULES.min_pre24h_pool_volume_usd) {
      drop(
        n,
        `Solana pool too thin before the notice (<$${RULES.min_pre24h_pool_volume_usd} in 24h)`,
        {
          coin_id: coinRef.id,
          mint,
          pool: pool.address,
          pre24h_volume_usd: pool.pre24h_volume_usd,
        }
      );
      continue;
    }

    // 3. 5-minute candles T-27h .. T+6h, priced in the token.
    const oRes = await cg(
      `/onchain/networks/solana/pools/${pool.address}/ohlcv/minute?aggregate=5&before_timestamp=${T0 + 21600}&limit=400&currency=usd&token=${mint}`,
      { validate: validateOhlcvResponse }
    );
    if (!oRes.ok) {
      recordFailure(listingKey(n), "ohlcv_minute", oRes);
      continue;
    }
    const candles = oRes.data.data.attributes.ohlcv_list
      .map((k) => k.map(Number))
      .sort((a, b) => a[0] - b[0]);
    const returns = eventReturns(candles, T);
    if (returns.price_before == null) {
      drop(n, "no completed candle in the 30 min before the notice", {
        coin_id: coinRef.id,
        mint,
        pool: pool.address,
      });
      continue;
    }

    // 4. Trades across ALL the token's Solana pools, two windows queried separately so a busy post-detection
    //    minute can't push pre-detection trades out of the page cap: [T-1h, T-1] and [T, T+59]. Ranges are inclusive.
    //    Each leg becomes a signed amount of our token (+ received by the trader, - sent); legs that touch
    //    neither side of our mint are skipped. A window with an API/schema error or a page cap is marked incomplete
    //    and its numbers are not published (pages come newest first, so a partial window misses the oldest trades).
    const legs = [];
    let pages = 0,
      skippedLegs = 0;
    const windows = {};
    for (const [name, from, to] of [
      ["pre", T0 - RULES.pre_window_s, T0 - 1],
      ["post", T0, T0 + 59],
    ]) {
      let cursor = null,
        p = 0,
        error = null;
      do {
        const r = await cg(
          `/onchain/networks/solana/tokens/${mint}/trades/range?from=${from}&to=${to}&per_page=300` +
            (cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""),
          { validate: validateTradesPage }
        );
        if (!r.ok) {
          error = r.error;
          recordFailure(listingKey(n), `trades_${name}`, r);
          break;
        }
        const page = r.data;
        for (const t of page.data) {
          const a = t?.attributes;
          if (!a) continue;
          const ts = Math.floor(Date.parse(a.block_timestamp) / 1000);
          const base = { ts, tx: a.tx_hash, wallet: a.tx_from_address };
          if (a.to_token_address === mint)
            legs.push({
              ...base,
              delta: Number(a.to_token_amount),
              px:
                a.price_to_in_usd == null ? null : Number(a.price_to_in_usd),
            });
          else if (a.from_token_address === mint)
            legs.push({
              ...base,
              delta: -Number(a.from_token_amount),
              px:
                a.price_from_in_usd == null
                  ? null
                  : Number(a.price_from_in_usd),
            });
          else skippedLegs++;
        }
        cursor = page.meta?.next_cursor || null;
        pages++;
      } while (cursor && ++p < 100);
      windows[name] = error
        ? { error, truncated: false, complete: false }
        : { error: null, truncated: !!cursor, complete: !cursor };
    }
    const split = splitTrades(legs, T, RULES.pre_window_s);
    const preOk = windows.pre.complete,
      postOk = windows.post.complete;

    // 5. Verify key transactions on Solana: the largest tx of the first buy group after T and the first tx of the top 3 pre-hour senders.
    const toCheck = [];
    if (postOk && split.first_buy_after)
      toCheck.push([
        "first_buy_after",
        split.first_buy_after.tx,
        split.first_buy_after.wallet,
      ]);
    if (preOk)
      for (const b of split.pre_buyers.slice(0, 3))
        toCheck.push(["pre_hour_buyer", b.txs[0], b.wallet]);
    const rpc_checks = [];
    for (const [role, tx, sender] of toCheck) {
      const r = await rpcTx(tx);
      if (INCREMENTAL && (!r || r.error)) {
        recordFailure(listingKey(n), "solana_rpc", { error: "transaction unavailable", retryable: true });
        break;
      }
      rpc_checks.push({
        role,
        tx,
        ...(r || { error: "not found" }),
        block_time_matches:
          r?.block_time != null
            ? role === "first_buy_after"
              ? r.block_time > T0
              : r.block_time < T0
            : null,
        signer_matches_sender: r?.signer ? r.signer === sender : null,
      });
    }

    if (INCREMENTAL && failures.some(f => f.ticker === listingKey(n))) continue;
    const slug = `${n.ticker.toLowerCase()}-${noticeExchange(n)}-${n.t.slice(0, 10)}`;
    const ev = {
      slug,
      symbol: n.ticker,
      name: coin.name || coinRef.name,
      coin_id: coinRef.id,
      exchange: ex.name,
      t: n.t,
      notice_detected_utc: n.detected_utc,
      notice_url: n.source,
      mint,
      native_chain: nativeChain,
      bridged,
      pool,
      pool_candidates: poolCands,
      ambiguous_symbol: ambiguous,
      returns,
      // wallet = tx_from_address as reported by CoinGecko (the transaction sender), not a verified token owner.
      pre_hour: preOk
        ? {
            trades: split.pre_trades,
            flat: split.pre_flat,
            buys: split.pre_buys,
            buy_usd: split.pre_buy_usd,
            buyers: split.pre_buyers.slice(0, 10),
          }
        : null,
      notice_second: postOk ? split.notice_second : null,
      first_buy_after: postOk ? split.first_buy_after : null,
      first_minute: postOk ? split.first_minute : null,
      rpc_checks,
      rpc_source: "Solana JSON-RPC getTransaction (finalized)",
      trades_windows: windows,
      trades_pages: pages,
      trades_usd_missing: split.usd_missing,
      trades_skipped_legs: skippedLegs,
      // from T-27h so the candle behind pre_24h (allowed up to 3h stale) is included
      candles: candles.filter(
        (k) => k[0] >= T0 - 86400 - 3 * 3600 && k[0] <= T0 + 21600
      ),
      data_source:
        "CoinGecko API (onchain pool OHLCV, token trades range, coins)",
      built_at: new Date().toISOString(),
    };
    if (ONLY) {
      writeFileSync(
        new URL(`data/events/${slug}.json`, root),
        JSON.stringify(ev, null, 1)
      );
    }
    kept.push(slug);
    keptEvents.push(ev);
    console.log(
      `kept ${slug}: pre1h ${returns.pre_1h}% post1h ${returns.post_1h}% preBuys ${preOk ? split.pre_buys : "n/a"} detSec ${postOk ? split.notice_second.buys : "n/a"} firstBuy +${postOk ? (split.first_buy_after?.seconds ?? "-") : "n/a"}s`
    );
  }

  const overlap = keptEvents.filter((ev) => isNoticeExcluded(ev, excluded));
  if (INCREMENTAL) {
    // A notice whose requests failed is neither kept nor excluded: it stays pending and is retried next run.
    const failedTickers = new Set(failures.map((f) => f.ticker));
    for (const n of notices) {
      if (plan.get(n) !== "process" || !failedTickers.has(listingKey(n))) continue;
      const steps = [...new Set(failures.filter((f) => f.ticker === listingKey(n)).map((f) => f.step))];
      pending.push(
        pendingRecord(
          n,
          `Data request failed (${steps.join(", ")}), retry at the next rebuild`,
          "retry"
        )
      );
    }
    if (failures.length) console.error("Failures (left pending, retried next run):", failures);
    const newEvents = keptEvents;
    // A separate repeat notice can share a failed ticker and still have a valid exclusion.
    const newExcluded = excluded;
    const allExcluded = [...prevExclusions.excluded, ...newExcluded];
    const included = [...prevSnapshot.included, ...newEvents.map((e) => e.slug)];
    if (included.length + allExcluded.length + pending.length !== notices.length ||
        new Set(included).size !== included.length) {
      throw new Error("Notice decisions do not balance; refusing to update");
    }
    const clash = newEvents.filter(
      (ev) =>
        isNoticeExcluded(ev, allExcluded) ||
        prevSnapshot.included.includes(ev.slug) ||
        existsSync(new URL(`data/events/${ev.slug}.json`, root))
    );
    if (clash.length) {
      console.error(
        "New events clash with published events or exclusions; writing nothing:",
        clash.map((e) => e.slug)
      );
      process.exitCode = 1;
    } else {
      for (const ev of newEvents) {
        writeFileSync(
          new URL(`data/events/${ev.slug}.json`, root),
          JSON.stringify(ev, null, 1),
          { flag: "wx" }
        );
      }
      for (const f of changedFiles) writeFileSync(f.url, JSON.stringify(f.notices, null, 2));
      if (newExcluded.length) {
        writeFileSync(
          exclusionsPath,
          JSON.stringify({ rules: prevExclusions.rules, excluded: allExcluded }, null, 1)
        );
      }
      const snapshot = {
        version: 1,
        complete: true,
        built_at: new Date().toISOString(),
        notice_count: notices.length,
        excluded_count: allExcluded.length,
        included,
        // The dataset as first published; the site counts what is new since then.
        baseline: prevSnapshot.baseline ?? {
          built_at: prevSnapshot.built_at,
          notice_count: prevSnapshot.notice_count,
          excluded_count: prevSnapshot.excluded_count,
          included: prevSnapshot.included,
        },
        pending,
        run: runInfo("incremental"),
      };
      writeFileSync(snapshotPath, JSON.stringify(snapshot, null, 2) + "\n");
      console.log(
        `incremental: ${newEvents.length} new event(s) [${newEvents.map((e) => e.slug).join(", ")}], ` +
          `${newExcluded.length} new exclusion(s), ${pending.length} pending`
      );
    }
  } else if (ONLY) {
    console.log(
      `--only mode: left data/exclusions.json, data/snapshot.json, and untouched event files unchanged.`
    );
    if (failures.length > 0) {
      console.error("Failures during --only run:", failures);
      process.exitCode = 1;
    }
  } else if (failures.length > 0) {
    console.error(
      `Run encountered ${failures.length} upstream/schema failure(s); NOT overwriting data/exclusions.json or data/snapshot.json:`,
      failures
    );
    process.exitCode = 1;
  } else if (overlap.length > 0) {
    console.error(
      `Exclusion consistency check failed (${overlap.length} overlapping event(s)); NOT overwriting data/exclusions.json or data/snapshot.json:`,
      overlap.map((e) => e.slug)
    );
    process.exitCode = 1;
  } else if (shouldPublishFullSnapshot({ only: Boolean(ONLY), failures })) {
    const keptSet = new Set(kept);
    const eventsDirUrl = new URL("data/events/", root);
    for (const ev of keptEvents) {
      writeFileSync(
        new URL(`${ev.slug}.json`, eventsDirUrl),
        JSON.stringify(ev, null, 1)
      );
    }
    for (const file of readdirSync(eventsDirUrl)) {
      if (!file.endsWith(".json")) continue;
      const fileSlug = file.slice(0, -5);
      if (!keptSet.has(fileSlug)) {
        unlinkSync(new URL(file, eventsDirUrl));
      }
    }
    writeFileSync(
      new URL("data/exclusions.json", root),
      JSON.stringify({ rules: RULES, excluded }, null, 1)
    );
    const snapshot = {
      version: 1,
      complete: true,
      built_at: new Date().toISOString(),
      notice_count: notices.length,
      excluded_count: excluded.length,
      included: [...kept].sort(),
      ...(prevSnapshot?.baseline ? { baseline: prevSnapshot.baseline } : {}),
      pending: [],
      run: runInfo("full"),
    };
    writeFileSync(
      new URL("data/snapshot.json", root),
      JSON.stringify(snapshot, null, 2) + "\n"
    );
  }

  console.log(
    `RPC ${RPC.includes("mainnet-beta") ? "public mainnet" : "custom"}: ${rpcCalls} calls, ${rpcFails} txs failed after retries`
  );
  console.log(
    `\nkept ${kept.length}, excluded ${excluded.length}, failures ${failures.length}; CoinGecko calls ${calls} (cached hits ${cached})`
  );
}
