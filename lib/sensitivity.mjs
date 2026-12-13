// Exact 60-minute sensitivity check computed directly from each event's stored 5-minute candles
// and the pipeline's candleAt / pct return math in lib/returns.mjs.
import { baselineSymmetricHourReturns, eventReturns, exactHourReturns } from "./returns.mjs";

const isNum = (v) => typeof v === "number" && Number.isFinite(v);

function median(values) {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

function pctText(v) {
  if (!isNum(v)) return "n/a";
  const sign = v > 0 ? "+" : v < 0 ? "-" : "";
  return `${sign}${Math.abs(v).toFixed(2)}%`;
}

function dominantSide(pre, post) {
  if (!isNum(pre) || !isNum(post)) return null;
  const absPre = Math.abs(pre);
  const absPost = Math.abs(post);
  if (absPost > absPre) return "after";
  if (absPre > absPost) return "before";
  return "tie";
}

function spanMinutes(candleUsed, key) {
  const atT = candleUsed?.at_t;
  const other = candleUsed?.[key];
  if (!isNum(atT) || !isNum(other)) return null;
  return key === "pre_1h" ? (atT - other) / 60 : (other - atT) / 60;
}

function summarizeVariant(events, computeFn) {
  const preVals = [];
  const postVals = [];
  let after = 0;
  let before = 0;
  let ties = 0;
  const beforeSymbols = [];
  const droppedFromHeadline = [];
  const flipped = [];
  const recomputed = [];

  for (const event of events) {
    const T = Date.parse(event?.t) / 1000;
    const candles = Array.isArray(event?.candles) ? event.candles : [];
    if (!Number.isFinite(T)) continue;

    const headline = eventReturns(candles, T);
    const exact = computeFn(candles, T);

    const headlinePaired = isNum(headline.pre_1h) && isNum(headline.post_1h);
    const exactPaired = isNum(exact.pre_1h) && isNum(exact.post_1h);
    const headlinePreSpanMinutes = spanMinutes(headline.candle_used, "pre_1h");
    const headlinePostSpanMinutes = spanMinutes(headline.candle_used, "post_1h");

    if (!exactPaired) {
      if (headlinePaired) {
        droppedFromHeadline.push({
          slug: event.slug,
          symbol: event.symbol,
          name: event.name,
          headlinePreSpanMinutes,
          headlinePostSpanMinutes,
        });
      }
      continue;
    }

    preVals.push(exact.pre_1h);
    postVals.push(exact.post_1h);

    const side = dominantSide(exact.pre_1h, exact.post_1h);
    if (side === "after") after += 1;
    else if (side === "before") {
      before += 1;
      beforeSymbols.push(event.symbol);
    } else if (side === "tie") {
      ties += 1;
    }

    if (headlinePaired) {
      const headlineSide = dominantSide(headline.pre_1h, headline.post_1h);
      if (headlineSide !== side) {
        flipped.push({
          slug: event.slug,
          symbol: event.symbol,
          name: event.name,
          headlinePre: headline.pre_1h,
          headlinePost: headline.post_1h,
          exactPre: exact.pre_1h,
          exactPost: exact.post_1h,
          headlineSide,
          exactSide: side,
        });
      }
      if (exact.pre_1h !== headline.pre_1h || exact.post_1h !== headline.post_1h) {
        recomputed.push({
          slug: event.slug,
          symbol: event.symbol,
          name: event.name,
          headlinePre: headline.pre_1h,
          headlinePost: headline.post_1h,
          exactPre: exact.pre_1h,
          exactPost: exact.post_1h,
          headlinePreSpanMinutes,
          headlinePostSpanMinutes,
          exactSide: side,
        });
      }
    }
  }

  const medianPre1h = median(preVals);
  const medianPost1h = median(postVals);

  return {
    pairs: preVals.length,
    after,
    before,
    ties,
    medianPre1h,
    medianPost1h,
    preText: pctText(medianPre1h),
    postText: pctText(medianPost1h),
    beforeSymbols,
    droppedFromHeadline,
    flipped,
    recomputed,
  };
}

/**
 * Runs both exact 60-minute sensitivity checks directly on the stored 5-minute candles:
 *   - `strict`: exact 60m before & after the 5-minute boundary at or before T (zero stale fallback candles)
 *   - `baselineCentered`: exact 60m before & after each event's own baseline candle close
 */
export function computeExactHourSensitivity(events) {
  const list = Array.isArray(events) ? events : [];
  return {
    strict: summarizeVariant(list, exactHourReturns),
    baselineCentered: summarizeVariant(list, baselineSymmetricHourReturns),
  };
}
