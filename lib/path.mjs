// Average-event price path around detection, the classic event-study picture.
// Each event's price is expressed relative to its own price at T, so every path passes through 0% at T.
import { candleAt } from "./returns.mjs";
import { median, mulberry32 } from "./stats.mjs";

/** % change from the price at T to the price at T + m minutes, for m in [from, to] by step. null where no fresh candle. */
export function eventPath(candles, T, { from = -120, to = 120, step = 5 } = {}) {
  const at = candleAt(candles, T)?.[4];
  const out = [];
  for (let m = from; m <= to; m += step) {
    const p = candleAt(candles, T + m * 60)?.[4];
    out.push({ m, v: at && p != null ? ((p - at) / at) * 100 : null });
  }
  return out;
}

/**
 * Median path across events with a 95% percentile bootstrap band at each offset (events resampled whole,
 * so the band keeps each event's own shape). Offsets with fewer than `minN` events get no value.
 */
export function medianPath(events, { iterations = 1000, seed = 20261213, minN = 3, band = true, ...opts } = {}) {
  const paths = events.map((e) => eventPath(e.candles, Math.floor(Date.parse(e.t) / 1000), opts));
  if (!paths.length) return [];
  const rand = mulberry32(seed);
  const resamples = band
    ? Array.from({ length: iterations }, () => Array.from({ length: paths.length }, () => Math.floor(rand() * paths.length)))
    : [];
  return paths[0].map(({ m }, i) => {
    const vals = paths.map((p) => p[i].v).filter((v) => v != null);
    if (vals.length < minN) return { m, n: vals.length, median: null, low: null, high: null };
    let low = null, high = null;
    if (band) {
      const meds = resamples
        .map((idx) => median(idx.map((j) => paths[j][i].v).filter((v) => v != null)))
        .filter((v) => v != null)
        .sort((a, b) => a - b);
      low = meds[Math.floor(0.025 * (meds.length - 1))];
      high = meds[Math.ceil(0.975 * (meds.length - 1))];
    }
    return { m, n: vals.length, median: median(vals), low, high };
  });
}

/**
 * How quiet the price was just before T. If the archive detected notices well after the exchange published them,
 * the listing jump would already show in the closes before T. Returns, per event with a price at T and at T - minutes,
 * the % move into T (from the close at T - minutes to the close at T) and the % move to the first close after T.
 */
export function leadIn(events, { minutes = 15, after = 5 } = {}) {
  return events
    .map((e) => {
      const p = eventPath(e.candles, Math.floor(Date.parse(e.t) / 1000), { from: -minutes, to: after, step: minutes + after });
      const before = p[0]?.v, next = p[1]?.v;
      if (before == null || next == null) return null;
      return { slug: e.slug, symbol: e.symbol, into: (100 / (1 + before / 100)) - 100, next };
    })
    .filter((r) => r != null);
}
