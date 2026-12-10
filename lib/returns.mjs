// Pure functions for Priced In. Shared by scripts/build-events.mjs and tested by lib/returns.test.mjs.
// Candles are [openTs, open, high, low, close, volume] with openTs in unix seconds.

/** Close of the last candle fully completed by `cut` (open + step <= cut), if it is not stale. */
export function priceAt(candles, cut, step = 300, maxStale = 1800) {
  let best = null;
  for (const k of candles) if (k[0] + step <= cut && (!best || k[0] > best[0])) best = k;
  if (!best) return null;
  return cut - (best[0] + step) <= maxStale ? best[4] : null;
}

/** Signed % change from a to b, 2 decimals; null if either side is missing. */
export function pct(a, b) {
  if (a == null || b == null || a === 0) return null;
  return Math.round(((b - a) / a) * 10000) / 100;
}

/** The four card returns around T. maxStale is longer for the 24h cutoff because quiet pools may not trade for hours. */
export function eventReturns(candles, T) {
  const p = (cut, stale) => priceAt(candles, cut, 300, stale);
  const atT = p(T, 1800);
  return {
    price_before: atT,
    pre_24h: pct(p(T - 86400, 3 * 3600), atT),
    pre_1h: pct(p(T - 3600, 1800), atT),
    post_1h: pct(atT, p(T + 3600, 1800)),
    post_6h: pct(atT, p(T + 21600, 1800)),
  };
}

/**
 * Splits trades around T.
 * trades: [{ ts, kind: "buy"|"sell", usd, wallet, tx }] (one row per pool leg).
 * Legs are merged per transaction (a routed swap shows up once per pool).
 * Returns the buys strictly in [T - window, T) and the first buy at or after T.
 */
export function splitTrades(trades, T, window = 3600) {
  const byTx = new Map();
  for (const t of trades) {
    const k = t.tx;
    const cur = byTx.get(k) || { ts: t.ts, kind: t.kind, usd: 0, wallet: t.wallet, tx: t.tx, legs: 0 };
    cur.usd += t.usd;
    cur.legs += 1;
    cur.ts = Math.min(cur.ts, t.ts);
    byTx.set(k, cur);
  }
  const txs = [...byTx.values()].sort((a, b) => a.ts - b.ts);
  const pre = txs.filter((t) => t.ts >= T - window && t.ts < T);
  const preBuys = pre.filter((t) => t.kind === "buy");
  const wallets = new Map();
  for (const b of preBuys) {
    const w = wallets.get(b.wallet) || { wallet: b.wallet, usd: 0, txs: [] };
    w.usd += b.usd;
    w.txs.push(b.tx);
    wallets.set(b.wallet, w);
  }
  const firstBuyAfter = txs.find((t) => t.kind === "buy" && t.ts >= T) || null;
  const minuteBuys = txs.filter((t) => t.kind === "buy" && t.ts >= T && t.ts < T + 60);
  return {
    pre_trades: pre.length,
    pre_buys: preBuys.length,
    pre_buy_usd: Math.round(preBuys.reduce((s, b) => s + b.usd, 0)),
    pre_buyers: [...wallets.values()].sort((a, b) => b.usd - a.usd).map((w) => ({ ...w, usd: Math.round(w.usd) })),
    first_minute: { buys: minuteBuys.length, usd: Math.round(minuteBuys.reduce((s, b) => s + b.usd, 0)), same_second_usd: Math.round(minuteBuys.filter((b) => b.ts === T).reduce((s, b) => s + b.usd, 0)) },
    first_buy_after: firstBuyAfter && { seconds: firstBuyAfter.ts - T, usd: Math.round(firstBuyAfter.usd), tx: firstBuyAfter.tx, wallet: firstBuyAfter.wallet },
  };
}
