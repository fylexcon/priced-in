// Phase 4 feasibility check for "Priced In".
// Usage: node scripts/feasibility.mjs [events.json]
// Needs Node 18+ and COINGECKO_API_KEY in .env (never printed).
// For each event it measures: CoinGecko calls + credits used, latency, the price path
// around the event time (from Solana pool OHLCV), the trades in the hour before,
// and how many /news items CoinGecko has for that coin (with posted_at).
// It also runs two Solana checks: RPC getSignaturesForAddress on the pool, and a Jupiter price.

import { readFileSync, writeFileSync, mkdirSync } from "node:fs";

const env = Object.fromEntries(
  readFileSync(new URL("../.env", import.meta.url), "utf8")
    .split(/\r?\n/).filter((l) => l && !l.startsWith("#") && l.includes("="))
    .map((l) => [l.slice(0, l.indexOf("=")).trim(), l.slice(l.indexOf("=") + 1).trim().replace(/^["']|["']$/g, "")])
);
const KEY = env.COINGECKO_API_KEY;
if (!KEY) throw new Error("COINGECKO_API_KEY missing in .env");
const CG = "https://pro-api.coingecko.com/api/v3";
const RPC = env.SOLANA_RPC_URL || "https://api.mainnet-beta.solana.com";

const log = [];
let calls = 0;
async function cg(path) {
  const t0 = performance.now();
  const res = await fetch(CG + path, { headers: { "x-cg-pro-api-key": KEY, accept: "application/json" } });
  const ms = Math.round(performance.now() - t0);
  calls++;
  const body = await res.json().catch(() => null);
  log.push({ path, status: res.status, ms });
  if (!res.ok) return { error: res.status, body };
  return body;
}
async function rpc(method, params) {
  const t0 = performance.now();
  const res = await fetch(RPC, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) });
  const body = await res.json().catch(() => null);
  log.push({ path: `RPC ${method}`, status: res.status, ms: Math.round(performance.now() - t0) });
  return body;
}

const pct = (a, b) => (a && b ? +(((b - a) / a) * 100).toFixed(2) : null);

async function resolveCoin(ev) {
  if (ev.coin_id && ev.mint) return ev;
  const s = await cg(`/search?query=${encodeURIComponent(ev.symbol)}`);
  const hit = (s?.coins || []).find((c) => c.symbol?.toUpperCase() === ev.symbol.toUpperCase());
  if (!hit) return { ...ev, note: "no CoinGecko coin for symbol" };
  const coin = await cg(`/coins/${hit.id}?localization=false&tickers=false&market_data=false&community_data=false&developer_data=false`);
  return { ...ev, coin_id: hit.id, mint: coin?.platforms?.solana || null };
}

async function checkEvent(ev0) {
  const ev = await resolveCoin(ev0);
  const out = { event: ev0, coin_id: ev.coin_id, mint: ev.mint };
  if (!ev.mint) return { ...out, verdict: "not a Solana token on CoinGecko" };

  const T = Math.floor(new Date(ev.t).getTime() / 1000);
  // 1. Pool rule (fixed, set before looking at results): among the token's top 3 Solana pools,
  //    take the one with the most USD volume in [T-24h, T), from hourly candles priced in the token.
  const pools = await cg(`/onchain/networks/solana/tokens/${ev.mint}/pools?page=1`);
  const cands = (pools?.data || []).slice(0, 3);
  out.pool_candidates = [];
  for (const p of cands) {
    const a = p.attributes?.address;
    const h = await cg(`/onchain/networks/solana/pools/${a}/ohlcv/hour?aggregate=1&before_timestamp=${T}&limit=24&currency=usd&token=${ev.mint}`);
    const vol = (h?.data?.attributes?.ohlcv_list || []).filter(([ts]) => ts + 3600 <= T).reduce((s, k) => s + Number(k[5] || 0), 0);
    out.pool_candidates.push({ address: a, name: p.attributes?.name, dex: p.relationships?.dex?.data?.id, pre24h_volume_usd: Math.round(vol), error: h?.error || null });
  }
  const best = out.pool_candidates.sort((x, y) => y.pre24h_volume_usd - x.pre24h_volume_usd)[0];
  out.pool = best || null;
  if (!best || !best.pre24h_volume_usd) return { ...out, verdict: "no Solana pool active before T" };
  const addr = best.address;

  // 2. 5-minute candles from T-24h to T+6h, priced in the token (not the pool's base by default).
  // Candle timestamps are the candle OPEN time. The price "at" a cutoff is the close of the last
  // candle that has fully COMPLETED by the cutoff (open + 300s <= cutoff), and it must be no older
  // than 30 minutes, else null (stale / no trading).
  const ohlcv = await cg(`/onchain/networks/solana/pools/${addr}/ohlcv/minute?aggregate=5&before_timestamp=${T + 6 * 3600}&limit=400&currency=usd&token=${ev.mint}`);
  const STEP = 300, STALE = 1800;
  const candles = (ohlcv?.data?.attributes?.ohlcv_list || []).map(([ts, o, h, l, c, v]) => ({ ts, o, c, v })).sort((a, b) => a.ts - b.ts);
  const at = (cut) => {
    const k = candles.filter((x) => x.ts + STEP <= cut).at(-1);
    return k && cut - (k.ts + STEP) <= STALE ? k.c : null;
  };
  out.candles = { count: candles.length, first: candles[0]?.ts, last: candles.at(-1)?.ts, error: ohlcv?.error || null };
  out.returns = {
    pre_24h_to_T: pct(at(T - 24 * 3600), at(T)),
    pre_1h_to_T: pct(at(T - 3600), at(T)),
    post_T_to_1h: pct(at(T), at(T + 3600)),
    post_T_to_6h: pct(at(T), at(T + 6 * 3600)),
  };

  // 3. Trades in [T-1h, T): Analyst-only range endpoint, params from/to (ISO or unix), token=<mint>
  //    so "buy" means buying our token. Follow meta.next_cursor; the response is inclusive, so filter.
  //    tx_from_address can be a router/bot: treat wallets as candidates, verify on Solscan (recipient + net token gain).
  const tl = [];
  let cursor = null, page = 0, trErr = null;
  do {
    const q = `/onchain/networks/solana/pools/${addr}/trades/range?from=${T - 3600}&to=${T}&per_page=300&token=${ev.mint}` + (cursor ? `&cursor=${encodeURIComponent(cursor)}` : "");
    const r = await cg(q);
    if (r?.error) { trErr = r.error; break; }
    tl.push(...(r?.data || []));
    cursor = r?.meta?.next_cursor || null;
  } while (cursor && ++page < 20);
  const inWin = tl.filter((t) => { const s = Date.parse(t.attributes?.block_timestamp) / 1000; return s >= T - 3600 && s < T; });
  const buys = inWin.filter((t) => t.attributes?.kind === "buy" && (!t.attributes?.to_token_address || t.attributes.to_token_address === ev.mint));
  const byWallet = {};
  for (const b of buys) {
    const w = b.attributes.tx_from_address;
    byWallet[w] ??= { usd: 0, txs: [] };
    byWallet[w].usd += Number(b.attributes.volume_in_usd || 0);
    byWallet[w].txs.push(b.attributes.tx_hash);
  }
  out.pre_hour = {
    http_error: trErr, pages: page + 1, raw: tl.length, in_window: inWin.length, buys: buys.length,
    top_buyers: Object.entries(byWallet).sort((a, b) => b[1].usd - a[1].usd).slice(0, 5).map(([w, x]) => ({ wallet: w, usd: Math.round(x.usd), tx_hash: x.txs[0] })),
  };

  // 4. News coverage for the coin
  const news = await cg(`/news?coin_id=${ev.coin_id}&type=news&per_page=20&page=1`); // posted_at = article publication time; context only, never T
  const items = Array.isArray(news) ? news : news?.data || [];
  out.news = { count_page1: items.length, newest: items[0]?.posted_at, oldest_on_page: items.at(-1)?.posted_at, sample: items.slice(0, 3).map((n) => ({ title: n.title, posted_at: n.posted_at, url: n.url, source: n.source_name })) };

  // 5. Solana: signatures on the pool (proves RPC reads work); Jupiter price for the mint
  const sigs = await rpc("getSignaturesForAddress", [addr, { limit: 5 }]);
  out.solana_rpc = { ok: Array.isArray(sigs?.result), latest: sigs?.result?.[0]?.signature, error: sigs?.error || (sigs ? null : "no/invalid JSON (rate limit?)") };
  try {
    const t0 = performance.now();
    const jr = await fetch(`https://api.jup.ag/price/v3?ids=${ev.mint}`);
    out.jupiter = { status: jr.status, ms: Math.round(performance.now() - t0), price: (await jr.json())?.[ev.mint]?.usdPrice ?? null };
  } catch (e) { out.jupiter = { error: String(e) }; }
  return out;
}

const file = process.argv[2] || new URL("./events.sample.json", import.meta.url);
const events = JSON.parse(readFileSync(file, "utf8"));
const keyBefore = await cg("/key");
const results = [];
for (const ev of events) {
  const c0 = calls;
  results.push({ ...(await checkEvent(ev).catch((e) => ({ event: ev, error: String(e) }))), cg_calls: calls - c0 });
}
const keyAfter = await cg("/key");
const summary = {
  run_at: new Date().toISOString(),
  events: results.length,
  cg_calls_total: calls,
  credits_used_account_wide: // /key counts the whole account, not just this run
    keyBefore?.current_remaining_monthly_calls != null && keyAfter?.current_remaining_monthly_calls != null
    ? keyBefore.current_remaining_monthly_calls - keyAfter.current_remaining_monthly_calls : "unknown",
  median_latency_ms: log.map((l) => l.ms).sort((a, b) => a - b)[Math.floor(log.length / 2)],
};
mkdirSync(new URL("../research/data/", import.meta.url), { recursive: true });
writeFileSync(new URL("../research/data/feasibility-output.json", import.meta.url), JSON.stringify({ summary, results, log }, null, 2));
console.log(JSON.stringify({ summary, results }, null, 2));
