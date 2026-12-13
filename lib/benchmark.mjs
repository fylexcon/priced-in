// Market benchmark: SOL's own USD return over the same cutoffs as each event, so a listing move can be
// read net of a market-wide move. Pure; tested by lib/benchmark.test.mjs. Prices are five-minute closes of a deep
// SOL/USDC pool from CoinGecko's onchain OHLCV endpoint (scripts/benchmark.mjs).

const isNum = (v) => typeof v === "number" && Number.isFinite(v);

/** The last price point at or before `sec`, if it is at most `maxAgeSec` old. Points are [ms, price]. */
export function priceAtOrBefore(points, sec, maxAgeSec = 600) {
  let best = null;
  for (const [ms, price] of points ?? []) {
    const s = ms / 1000;
    if (s <= sec && isNum(price) && (!best || s > best[0])) best = [s, price];
  }
  return best && sec - best[0] <= maxAgeSec ? best[1] : null;
}

const pct = (a, b) => (isNum(a) && isNum(b) && b !== 0 ? Number(((a / b - 1) * 100).toFixed(2)) : null);

/**
 * SOL returns over the same windows as the event's own returns: the close of each 5-minute candle the event used
 * (open + 300s). Falls back to T-3600, T and T+3600 when the event has no candle times.
 */
export function benchmarkReturns(event, points) {
  const t = Math.floor(Date.parse(event.t) / 1000);
  const used = event?.returns?.candle_used ?? {};
  const close = (open, fallback) => (isNum(open) ? open + 300 : fallback);
  const atT = close(used.at_t, t);
  const pre = isNum(event?.returns?.pre_1h) ? close(used.pre_1h, t - 3600) : null;
  const post = isNum(event?.returns?.post_1h) ? close(used.post_1h, t + 3600) : null;
  const pT = priceAtOrBefore(points, atT);
  return {
    sol_pre_1h: pre == null ? null : pct(pT, priceAtOrBefore(points, pre)),
    sol_post_1h: post == null ? null : pct(priceAtOrBefore(points, post), pT),
  };
}

/** Events with returns net of SOL's move over the same windows; events without a benchmark keep null returns. */
export function marketAdjusted(events, benchmark) {
  return events.map((e) => {
    const b = benchmark?.[e.slug];
    const sub = (a, s) => (isNum(a) && isNum(s) ? Number((a - s).toFixed(2)) : null);
    return { ...e, returns: { ...e.returns, pre_1h: sub(e.returns.pre_1h, b?.sol_pre_1h), post_1h: sub(e.returns.post_1h, b?.sol_post_1h) } };
  });
}
