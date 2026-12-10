// Priced In data pipeline (M1b).
// Input:  data/notices.upbit.json (from scripts/fetch-notices.mjs)
// Output: data/events/<slug>.json for every kept event, data/exclusions.json with a reason for each dropped notice.
// Raw API responses are cached in data/cache/ (gitignored), so re-runs cost no credits.
// Usage: node scripts/build-events.mjs [--only=SANC,CARDS] [--refresh]
// The CoinGecko key is read from .env and never printed.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
import { eventReturns, splitTrades } from "../lib/returns.mjs";

const root = new URL("../", import.meta.url);
const env = existsSync(new URL(".env", root))
  ? Object.fromEntries(readFileSync(new URL(".env", root), "utf8").split(/\r?\n/).filter((l) => l.includes("=") && !l.startsWith("#")).map((l) => [l.slice(0, l.indexOf("=")).trim(), l.slice(l.indexOf("=") + 1).trim().replace(/^["']|["']$/g, "")]))
  : {};
const KEY = process.env.COINGECKO_API_KEY || env.COINGECKO_API_KEY;
if (!KEY) throw new Error("Set COINGECKO_API_KEY in .env");
const args = Object.fromEntries(process.argv.slice(2).map((a) => a.replace(/^--/, "").split("=")));
const ONLY = args.only ? new Set(args.only.split(",")) : null;

// Fixed rules, set before looking at results.
const RULES = {
  exchange: "Upbit",
  notice_type: "Spot Listing",
  min_pre24h_pool_volume_usd: 1000, // the chosen Solana pool must have traded at least this much in [T-24h, T)
  pre_window_s: 3600,
  post_scan_s: 300, // look 5 min after T for the first buy
  stable_categories: ["Stablecoins", "USD Stablecoin", "Fiat-backed Stablecoin"],
};

const CG = "https://pro-api.coingecko.com/api/v3";
mkdirSync(new URL("data/cache/", root), { recursive: true });
mkdirSync(new URL("data/events/", root), { recursive: true });
let calls = 0, cached = 0;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function cg(path, { cache = true } = {}) {
  const f = new URL(`data/cache/${createHash("sha1").update(path).digest("hex")}.json`, root);
  if (cache && !args.refresh && existsSync(f)) { cached++; return JSON.parse(readFileSync(f, "utf8")); }
  for (let attempt = 0; attempt < 3; attempt++) {
    const res = await fetch(CG + path, { headers: { "x-cg-pro-api-key": KEY, accept: "application/json" } });
    calls++;
    if (res.status === 429) { await sleep(2000 * (attempt + 1)); continue; }
    const body = await res.json().catch(() => null);
    if (!res.ok) return { __error: res.status };
    if (cache) writeFileSync(f, JSON.stringify(body));
    return body;
  }
  return { __error: 429 };
}

// 1. Symbol -> Solana coins, from one /coins/list call.
const list = await cg("/coins/list?include_platform=true");
const solBySymbol = new Map();
for (const c of list) {
  if (!c.platforms?.solana) continue;
  const s = c.symbol.toUpperCase();
  if (!solBySymbol.has(s)) solBySymbol.set(s, []);
  solBySymbol.get(s).push(c);
}

const notices = JSON.parse(readFileSync(new URL("data/notices.upbit.json", root), "utf8"));
const seen = new Set();
const kept = [], excluded = [];
const drop = (n, reason, extra = {}) => excluded.push({ ticker: n.ticker, t: n.t, source: n.source, reason, ...extra });

for (const n of notices) {
  if (n.error || !n.t) { drop(n, "could not parse notice page"); continue; }
  if (n.type !== RULES.notice_type) { drop(n, `not a ${RULES.notice_type} notice (${n.type})`); continue; }
  if (ONLY && !ONLY.has(n.ticker)) continue;
  if (seen.has(n.ticker)) { drop(n, "repeat notice for a ticker already listed earlier (new market only)"); continue; }
  seen.add(n.ticker);

  // Upbit sometimes suffixes tickers (MEME2, UP2, META2) when the symbol is taken.
  const sym = n.ticker.replace(/2$/, "");
  const cands = solBySymbol.get(n.ticker) || solBySymbol.get(sym) || [];
  if (!cands.length) { drop(n, "no CoinGecko coin with this symbol has a Solana mint"); continue; }
  let coinRef = cands[0], ambiguous = false;
  if (cands.length > 1) {
    // Pick the highest-ranked match from /search; record the ambiguity.
    const s = await cg(`/search?query=${encodeURIComponent(sym)}`);
    const ranked = (s?.coins || []).filter((c) => cands.some((x) => x.id === c.id));
    if (ranked[0]) coinRef = cands.find((x) => x.id === ranked[0].id);
    ambiguous = true;
  }
  const coin = await cg(`/coins/${coinRef.id}?localization=false&tickers=false&market_data=false&community_data=false&developer_data=false`);
  if ((coin?.categories || []).some((c) => RULES.stable_categories.includes(c))) { drop(n, "stablecoin", { coin_id: coinRef.id }); continue; }
  // The CoinGecko coin must actually trade on Upbit, or the Solana mint belongs to a different token with the same ticker.
  const upbit = await cg(`/coins/${coinRef.id}/tickers?exchange_ids=upbit&page=1`);
  if (!(upbit?.tickers || []).length) { drop(n, "symbol matches a Solana coin, but CoinGecko shows no Upbit market for it (likely a different token)", { coin_id: coinRef.id }); continue; }
  const mint = coinRef.platforms.solana;
  const nativeChain = coin?.asset_platform_id ?? null; // null = own chain
  const bridged = nativeChain !== "solana";
  const T = Math.floor(Date.parse(n.t) / 1000);

  // 2. Pool rule: among the token's top 3 Solana pools, the most USD volume in [T-24h, T).
  const pools = await cg(`/onchain/networks/solana/tokens/${mint}/pools?page=1`);
  const poolCands = [];
  for (const p of (pools?.data || []).slice(0, 3)) {
    const a = p.attributes.address;
    const h = await cg(`/onchain/networks/solana/pools/${a}/ohlcv/hour?aggregate=1&before_timestamp=${T}&limit=24&currency=usd&token=${mint}`);
    const vol = (h?.data?.attributes?.ohlcv_list || []).filter(([ts]) => ts + 3600 <= T).reduce((s, k) => s + Number(k[5] || 0), 0);
    poolCands.push({ address: a, name: p.attributes.name, dex: p.relationships?.dex?.data?.id, pre24h_volume_usd: Math.round(vol) });
  }
  poolCands.sort((a, b) => b.pre24h_volume_usd - a.pre24h_volume_usd);
  const pool = poolCands[0];
  if (!pool) { drop(n, "no Solana pool on CoinGecko", { coin_id: coinRef.id, mint }); continue; }
  if (pool.pre24h_volume_usd < RULES.min_pre24h_pool_volume_usd) {
    drop(n, `Solana pool too thin before the notice (<$${RULES.min_pre24h_pool_volume_usd} in 24h)`, { coin_id: coinRef.id, mint, pool: pool.address, pre24h_volume_usd: pool.pre24h_volume_usd });
    continue;
  }

  // 3. 5-minute candles T-27h .. T+6h, priced in the token.
  const o = await cg(`/onchain/networks/solana/pools/${pool.address}/ohlcv/minute?aggregate=5&before_timestamp=${T + 21600}&limit=400&currency=usd&token=${mint}`);
  const candles = (o?.data?.attributes?.ohlcv_list || []).map((k) => k.map(Number)).sort((a, b) => a[0] - b[0]);
  const returns = eventReturns(candles, T);
  if (returns.price_before == null || returns.post_1h == null) {
    drop(n, "no completed candles around the notice time", { coin_id: coinRef.id, mint, pool: pool.address });
    continue;
  }

  // 4. Trades across ALL the token's Solana pools, two windows queried separately so a busy post-notice
  //    minute can't push pre-notice trades out of the page cap: [T-1h, T-1] and [T, T+59]. Ranges are inclusive.
  const trades = [];
  let pages = 0, tradeError = null, truncated = false;
  for (const [from, to] of [[T - RULES.pre_window_s, T - 1], [T, T + 59]]) {
    let cursor = null, p = 0;
    do {
      const r = await cg(`/onchain/networks/solana/tokens/${mint}/trades/range?from=${from}&to=${to}&per_page=300` + (cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""));
      if (r?.__error) { tradeError = r.__error; break; }
      for (const t of r?.data || []) {
        const a = t.attributes;
        // "buy" = the trade delivers our mint, regardless of which side is the pool's base token
        const kind = a.to_token_address === mint ? "buy" : a.from_token_address === mint ? "sell" : a.kind;
        trades.push({ ts: Math.floor(Date.parse(a.block_timestamp) / 1000), kind, usd: Number(a.volume_in_usd || 0), wallet: a.tx_from_address, tx: a.tx_hash });
      }
      cursor = r?.meta?.next_cursor || null;
      pages++;
    } while (cursor && ++p < 100);
    if (cursor) truncated = true;
  }
  const split = splitTrades(trades, T, RULES.pre_window_s);

  const slug = `${n.ticker.toLowerCase()}-upbit-${n.t.slice(0, 10)}`;
  const ev = {
    slug, symbol: n.ticker, name: coin?.name || coinRef.name, coin_id: coinRef.id, exchange: RULES.exchange,
    t: n.t, notice_detected_utc: n.detected_utc, notice_url: n.source,
    mint, native_chain: nativeChain, bridged, pool, pool_candidates: poolCands, ambiguous_symbol: ambiguous,
    returns,
    pre_hour: { trades: split.pre_trades, buys: split.pre_buys, buy_usd: split.pre_buy_usd, buyers: split.pre_buyers.slice(0, 10) },
    first_buy_after: split.first_buy_after,
    first_minute: split.first_minute,
    trades_error: tradeError, trades_pages: pages, trades_truncated: truncated,
    candles: candles.filter((k) => k[0] >= T - 86400 && k[0] <= T + 21600),
    data_source: "CoinGecko API (onchain pool OHLCV, token trades range, coins)",
    built_at: new Date().toISOString(),
  };
  writeFileSync(new URL(`data/events/${slug}.json`, root), JSON.stringify(ev, null, 1));
  kept.push(slug);
  console.log(`kept ${slug}: pre1h ${returns.pre_1h}% post1h ${returns.post_1h}% preBuys ${split.pre_buys} firstBuy +${split.first_buy_after?.seconds ?? "-"}s`);
}

writeFileSync(new URL("data/exclusions.json", root), JSON.stringify({ rules: RULES, excluded }, null, 1));
console.log(`\nkept ${kept.length}, excluded ${excluded.length}; CoinGecko calls ${calls} (cached hits ${cached})`);
