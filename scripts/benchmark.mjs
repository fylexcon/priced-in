// Adds SOL's USD return over each event's own cutoffs to data/benchmark.json, from five-minute candles of a deep
// SOL/USDC pool on Solana (the same CoinGecko onchain OHLCV endpoint the events use). Only events without an entry
// from this source are fetched, one call each; published entries are kept. Needs COINGECKO_API_KEY.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { benchmarkReturns } from "../lib/benchmark.mjs";
import { fetchCgWithRetry } from "../lib/pipeline.mjs";
import { loadSnapshotEvents } from "../lib/snapshot.mjs";

const SOL = "So11111111111111111111111111111111111111112";
// Orca SOL/USDC whirlpool, then Raydium SOL/USDC, as a fallback when the first has no candles for a window.
const POOLS = ["Czfq3xZZDmsdGdUyrNLtRhGc47cXcZtLG4crryfu44zE", "58oQChx4yWmvKdwLLZzBi4ChoCc2fqCUWBkwMihLYQo2"];
const SOURCE = "/onchain/networks/solana/pools/{pool}/ohlcv/minute?aggregate=5 (SOL/USDC)";

const root = process.cwd();
const KEY = process.env.COINGECKO_API_KEY;
if (!KEY) throw new Error("Set COINGECKO_API_KEY");
const out = path.join(root, "data", "benchmark.json");
let bench = existsSync(out) ? JSON.parse(readFileSync(out, "utf8")) : null;
if (!bench || bench.source !== SOURCE) bench = { source: SOURCE, events: {} };
const events = loadSnapshotEvents(path.join(root, "data", "events"), path.join(root, "data", "exclusions.json"), path.join(root, "data", "snapshot.json"));

const validate = (d) => {
  const list = d?.data?.attributes?.ohlcv_list;
  return Array.isArray(list) && list.length > 0 ? { ok: true, data: d } : { ok: false, error: "no candles", retryable: false };
};

let calls = 0, added = 0;
for (const e of events) {
  if (bench.events[e.slug]) continue;
  const t = Math.floor(Date.parse(e.t) / 1000);
  let entry = null;
  for (const pool of POOLS) {
    const res = await fetchCgWithRetry({
      url: `https://pro-api.coingecko.com/api/v3/onchain/networks/solana/pools/${pool}/ohlcv/minute?aggregate=5&before_timestamp=${t + 7200}&limit=60&currency=usd&token=${SOL}`,
      headers: { "x-cg-pro-api-key": KEY, accept: "application/json" },
      validate,
      onCall: () => calls++,
    });
    await new Promise((r) => setTimeout(r, 250));
    if (!res.ok) { console.log(`${e.slug}: ${pool.slice(0, 6)} ${res.error}`); continue; }
    // Each candle's close stands at open + 300s, the same convention as the events' own candles.
    const points = res.data.data.attributes.ohlcv_list.map((k) => [(Number(k[0]) + 300) * 1000, Number(k[4])]);
    const b = benchmarkReturns(e, points);
    if ((e.returns.pre_1h != null && b.sol_pre_1h == null) || (e.returns.post_1h != null && b.sol_post_1h == null)) {
      console.log(`${e.slug}: ${pool.slice(0, 6)} gaps at the cutoffs`);
      continue;
    }
    entry = { ...b, pool, candles: points.length };
    break;
  }
  if (!entry) continue;
  bench.events[e.slug] = entry;
  added++;
  console.log(`${e.slug}: SOL pre1h ${entry.sol_pre_1h}% post1h ${entry.sol_post_1h}%`);
}
bench.built_at = new Date().toISOString();
writeFileSync(out, JSON.stringify(bench, null, 2) + "\n");
console.log(`benchmark: added ${added}, CoinGecko calls ${calls}`);
