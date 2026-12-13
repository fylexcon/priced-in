import { candleAt, eventReturns, pct } from "./returns.mjs";

const HOUR = 3600;
// Below ten windows even a single observation represents more than a decile.
export const MIN_CONTROLS = 10;

// Use the same completed 5m close and 30m age limit as the headline at every
// cutoff. Adjacent hours share an endpoint. A missing close breaks both hours.
export function controlReturns(candles, T) {
  const returns = [];
  const firstOpen = candles.reduce((min, [open]) => Math.min(min, open), Infinity);
  let end = candleAt(candles, T - 2 * HOUR);
  for (let cut = T - 3 * HOUR; cut > firstOpen; cut -= HOUR) {
    const start = candleAt(candles, cut);
    const value = pct(start?.[4], end?.[4]);
    if (Number.isFinite(value)) returns.push(value);
    end = start;
  }
  return returns;
}

function median(values) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

function ranks(controls, after) {
  const below = controls.filter(value => value < after).length;
  const n = controls.length;
  // Strictly above nearest-rank p means at least ceil(p * n) controls
  // are strictly lower. Ties never count as exceeding the threshold.
  return {
    below,
    percentile: 100 * below / n,
    above90: below >= Math.ceil(0.90 * n),
    above95: below >= Math.ceil(0.95 * n),
  };
}

export function computeControls(events) {
  const rows = [];
  const excluded = [];
  const pooled = [];
  for (const { slug, symbol, candles, t } of events) {
    const T = Math.floor(Date.parse(t) / 1000);
    const { post_1h: after, pre_1h: before } = eventReturns(candles, T);
    const controls = controlReturns(candles, T);
    const count = controls.length;
    if (!Number.isFinite(after) || count < MIN_CONTROLS) {
      excluded.push({ slug, symbol, count, reason: !Number.isFinite(after) ? "missing after return" : "too few controls" });
      continue;
    }
    const sizes = controls.map(Math.abs);
    pooled.push(...sizes);
    rows.push({
      slug, symbol, count, after,
      signed: ranks(controls, after),
      absolute: ranks(sizes, Math.abs(after)),
      // The hour before detection, ranked the same way, to see whether a move had already happened.
      before: Number.isFinite(before) ? ranks(sizes, Math.abs(before)) : null,
    });
  }
  const totals = key => ({
    above90: rows.filter(row => row[key].above90).length,
    above95: rows.filter(row => row[key].above95).length,
  });
  return {
    rows, excluded,
    windows: pooled.length,
    medianAbsoluteControl: median(pooled),
    medianAbsoluteAfter: median(rows.map(row => Math.abs(row.after))),
    signed: totals("signed"),
    absolute: totals("absolute"),
  };
}
