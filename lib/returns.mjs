// Pure functions for Priced In. Shared by scripts/build-events.mjs and tested by lib/returns.test.mjs.
// Candles are [openTs, open, high, low, close, volume] with openTs in unix seconds.

/** The last candle fully completed by `cut` (open + step <= cut), or null if none or if it is older than maxStale. */
export function candleAt(candles, cut, step = 300, maxStale = 1800) {
  let best = null;
  for (const k of candles) if (k[0] + step <= cut && (!best || k[0] > best[0])) best = k;
  if (!best) return null;
  return cut - (best[0] + step) <= maxStale ? best : null;
}

/** Close of candleAt(...), or null. */
export function priceAt(candles, cut, step = 300, maxStale = 1800) {
  return candleAt(candles, cut, step, maxStale)?.[4] ?? null;
}

/** Signed % change from a to b, 2 decimals; null if either side is missing. */
export function pct(a, b) {
  if (a == null || b == null || a === 0) return null;
  return Math.round(((b - a) / a) * 10000) / 100;
}

/**
 * The four card returns around T, plus the open time of each candle used (so every number can be checked).
 * maxStale is longer for the 24h cutoff because quiet pools may not trade for hours.
 */
export function eventReturns(candles, T) {
  const c = (cut, stale) => candleAt(candles, cut, 300, stale);
  const k = { at_t: c(T, 1800), pre_24h: c(T - 86400, 3 * 3600), pre_1h: c(T - 3600, 1800), post_1h: c(T + 3600, 1800), post_6h: c(T + 21600, 1800) };
  const px = (x) => x?.[4] ?? null;
  const atT = px(k.at_t);
  return {
    price_before: atT,
    pre_24h: pct(px(k.pre_24h), atT),
    pre_1h: pct(px(k.pre_1h), atT),
    post_1h: pct(atT, px(k.post_1h)),
    post_6h: pct(atT, px(k.post_6h)),
    candle_used: Object.fromEntries(Object.entries(k).map(([n, x]) => [n, x ? x[0] : null])),
  };
}

/**
 * Strict exact 60-minute sensitivity returns around T: requires the immediate completed 5-minute candle
 * at the 5-minute boundary at or before T, T-1h, and T+1h (zero stale fallback candles, guaranteeing
 * exact 60m before and exact 60m after).
 */
export function exactHourReturns(candles, T, step = 300) {
  const gridCut = Math.floor(T / step) * step;
  const k = {
    at_t: candleAt(candles, gridCut, step, 0),
    pre_1h: candleAt(candles, gridCut - 3600, step, 0),
    post_1h: candleAt(candles, gridCut + 3600, step, 0),
  };
  const px = (x) => x?.[4] ?? null;
  const atT = px(k.at_t);
  return {
    price_before: atT,
    pre_1h: pct(px(k.pre_1h), atT),
    post_1h: pct(atT, px(k.post_1h)),
    candle_used: Object.fromEntries(Object.entries(k).map(([n, x]) => [n, x ? x[0] : null])),
  };
}

/**
 * Exact symmetric 60-minute returns centered on each event's own baseline candle close
 * (requires exact completed candles 60m before and 60m after the baseline close).
 */
export function baselineSymmetricHourReturns(candles, T, step = 300, maxBaselineStale = 1800) {
  const at_t = candleAt(candles, T, step, maxBaselineStale);
  const baseClose = at_t ? at_t[0] + step : null;
  const k = {
    at_t,
    pre_1h: baseClose == null ? null : candleAt(candles, baseClose - 3600, step, 0),
    post_1h: baseClose == null ? null : candleAt(candles, baseClose + 3600, step, 0),
  };
  const px = (x) => x?.[4] ?? null;
  const atT = px(k.at_t);
  return {
    price_before: atT,
    pre_1h: pct(px(k.pre_1h), atT),
    post_1h: pct(atT, px(k.post_1h)),
    candle_used: Object.fromEntries(Object.entries(k).map(([n, x]) => [n, x ? x[0] : null])),
  };
}

/**
 * Nets pool legs into one row per transaction.
 * legs: [{ ts, tx, wallet, delta, px }] where delta is the signed amount of OUR token the trader received
 * in that leg (+ received, - sent) and px its USD price in that leg (null if unknown).
 * A tx is a "buy" only if the trader ends up with more of the token, a "sell" if less, else "flat"
 * (round trip or pure routing). USD = |net tokens| x the leg-weighted token price.
 */
export function mergeLegs(legs) {
  const byTx = new Map();
  for (const l of legs) {
    const cur = byTx.get(l.tx) || { ts: l.ts, tx: l.tx, wallet: l.wallet, net: 0, gross: 0, pxw: 0, pxAmt: 0, legs: 0 };
    cur.net += l.delta;
    cur.gross += Math.abs(l.delta);
    if (l.px != null && Number.isFinite(l.px)) { cur.pxw += l.px * Math.abs(l.delta); cur.pxAmt += Math.abs(l.delta); }
    cur.legs += 1;
    cur.ts = Math.min(cur.ts, l.ts);
    byTx.set(l.tx, cur);
  }
  return [...byTx.values()].map((t) => {
    const eps = 1e-9 * t.gross;
    const kind = t.net > eps ? "buy" : t.net < -eps ? "sell" : "flat";
    const price = t.pxAmt > 0 ? t.pxw / t.pxAmt : null;
    return { ts: t.ts, tx: t.tx, wallet: t.wallet, kind, tokens: Math.abs(t.net), usd: price == null ? null : Math.abs(t.net) * price, legs: t.legs };
  }).sort((a, b) => a.ts - b.ts || (a.tx < b.tx ? -1 : 1));
}

const sumUsd = (xs) => Math.round(xs.reduce((s, b) => s + (b.usd ?? 0), 0));

/**
 * Splits merged transactions around the notice time T (may carry sub-second precision).
 * Block timestamps are whole seconds, so the block second containing T (T0 = floor(T)) cannot be ordered
 * against the notice: it is reported on its own ("notice second") and is in neither the pre window nor first_buy_after.
 *   pre:   T0 - window <= ts < T0
 *   after: ts > T0
 */
export function splitTrades(legs, T, window = 3600) {
  const T0 = Math.floor(T);
  const txs = mergeLegs(legs);
  const pre = txs.filter((t) => t.ts >= T0 - window && t.ts < T0);
  const preBuys = pre.filter((t) => t.kind === "buy");
  const wallets = new Map();
  for (const b of preBuys) {
    const w = wallets.get(b.wallet) || { wallet: b.wallet, usd: 0, txs: [] };
    w.usd += b.usd ?? 0;
    w.txs.push(b.tx);
    wallets.set(b.wallet, w);
  }
  const buys = txs.filter((t) => t.kind === "buy");
  const sameSecond = buys.filter((t) => t.ts === T0);
  const after = buys.filter((t) => t.ts > T0);
  let firstBuyAfter = null;
  if (after.length) {
    // All buys in the first block second after T share a timestamp; their order inside the block is not known.
    const s = after[0].ts;
    const group = after.filter((t) => t.ts === s);
    const big = group.reduce((m, t) => ((t.usd ?? 0) > (m.usd ?? 0) ? t : m), group[0]);
    firstBuyAfter = { seconds: s - T0, buys: group.length, usd: sumUsd(group), tx: big.tx, wallet: big.wallet };
  }
  const minute = buys.filter((t) => t.ts >= T0 && t.ts < T0 + 60);
  return {
    pre_trades: pre.length,
    pre_flat: pre.filter((t) => t.kind === "flat").length,
    pre_buys: preBuys.length,
    pre_buy_usd: sumUsd(preBuys),
    pre_buyers: [...wallets.values()].sort((a, b) => b.usd - a.usd).map((w) => ({ ...w, usd: Math.round(w.usd) })),
    usd_missing: txs.filter((t) => t.kind !== "flat" && t.usd == null).length,
    notice_second: { buys: sameSecond.length, usd: sumUsd(sameSecond) },
    first_minute: { buys: minute.length, usd: sumUsd(minute), same_second_usd: sumUsd(sameSecond) },
    first_buy_after: firstBuyAfter,
  };
}
