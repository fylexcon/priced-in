// Adds SOL's USD return over each event's own cutoffs to data/benchmark.json. Only events without an entry are
// fetched, one CoinGecko call each; published entries are kept. Needs COINGECKO_API_KEY.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { benchmarkReturns } from "../lib/benchmark.mjs";
import { fetchCgWithRetry } from "../lib/pipeline.mjs";
import { loadSnapshotEvents } from "../lib/snapshot.mjs";

const root = process.cwd();
const KEY = process.env.COINGECKO_API_KEY;
if (!KEY) throw new Error("Set COINGECKO_API_KEY");
const out = path.join(root, "data", "benchmark.json");
const bench = existsSync(out) ? JSON.parse(readFileSync(out, "utf8")) : { source: "/coins/solana/market_chart/range", events: {} };
const events = loadSnapshotEvents(path.join(root, "data", "events"), path.join(root, "data", "exclusions.json"), path.join(root, "data", "snapshot.json"));

let calls = 0, added = 0;
for (const e of events) {
  if (bench.events[e.slug]) continue;
  const t = Math.floor(Date.parse(e.t) / 1000);
  const url = `https://pro-api.coingecko.com/api/v3/coins/solana/market_chart/range?vs_currency=usd&from=${t - 7200}&to=${t + 7200}`;
  const res = await fetchCgWithRetry({
    url,
    headers: { "x-cg-pro-api-key": KEY, accept: "application/json" },
    validate: (d) => (Array.isArray(d?.prices) && d.prices.length > 0 ? { ok: true, data: d } : { ok: false, error: "no prices", retryable: true }),
    onCall: () => calls++,
  });
  if (!res.ok) { console.log(`skip ${e.slug}: ${res.error}`); continue; }
  const b = benchmarkReturns(e, res.data.prices);
  bench.events[e.slug] = { ...b, points: res.data.prices.length };
  added++;
  console.log(`${e.slug}: SOL pre1h ${b.sol_pre_1h}% post1h ${b.sol_post_1h}% (${res.data.prices.length} points)`);
  await new Promise((r) => setTimeout(r, 250));
}
bench.built_at = new Date().toISOString();
writeFileSync(out, JSON.stringify(bench, null, 2) + "\n");
console.log(`benchmark: added ${added}, CoinGecko calls ${calls}`);
