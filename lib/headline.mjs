// The dataset headline used by the summary share card (/summary-card.png) and its "Share on X" text.
// Pure; tested by lib/headline.test.mjs. Counts only paired events (returns at both one-hour cutoffs).
import { computeStats } from "./snapshot.mjs";

const isNum = (v) => typeof v === "number" && Number.isFinite(v);

function pctText(v) {
  if (!isNum(v)) return "n/a";
  const sign = v > 0 ? "+" : v < 0 ? "-" : "";
  return `${sign}${Math.abs(v).toFixed(2)}%`;
}

export function buildHeadline(events) {
  const stats = computeStats(events);
  let after = 0;
  let before = 0;
  for (const e of events) {
    const pre = e?.returns?.pre_1h;
    const post = e?.returns?.post_1h;
    if (!isNum(pre) || !isNum(post)) continue;
    if (Math.abs(post) > Math.abs(pre)) after += 1;
    else if (Math.abs(pre) > Math.abs(post)) before += 1;
  }
  const pairs = stats.comparableCount;
  const preText = pctText(stats.medianPre1h);
  const postText = pctText(stats.medianPost1h);
  const claim = pairs
    ? `In ${after} of ${pairs} Upbit listings, the Solana price moved more in the hour after archive detection than in the hour before.`
    : "No events with returns at both one-hour cutoffs yet.";
  return {
    pairs,
    after,
    before,
    events: stats.count,
    preText,
    postText,
    claim,
    shareText: pairs
      ? `Upbit listings on Solana, ${pairs} paired events: median ${preText} in the hour before archive detection, ${postText} in the hour after. ${after} of ${pairs} moved more after.`
      : claim,
  };
}
