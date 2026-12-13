import { eventExchange, getAllEvents, getBenchmark } from "@/lib/events";
import { computeControls } from "@/lib/controls.mjs";
import { priorListings } from "@/lib/stats.mjs";
import { buildEventUrl, describeBaselineCandle, resolveSiteOrigin, returnCandleSpan } from "@/lib/share.mjs";

export const dynamic = "force-static";

function cell(value: number | string | null | undefined) {
  if (value == null) return "";
  if (typeof value === "number") return Number.isFinite(value) ? String(value) : "";
  const safe = /^[\s]*[=+@-]/.test(value) ? "'" + value : value;
  return '"' + safe.replaceAll('"', '""') + '"';
}

export function GET() {
  const origin = resolveSiteOrigin();
  const header = [
    "symbol", "exchange", "detected_utc", "solana_mint", "pool",
    "pre_1h_pct", "post_1h_pct", "post_6h_pct",
    "pre_hour_buys_usd", "detection_minute_buys_usd", "event_url",
    "baseline_close_utc", "before_span_minutes", "after_span_minutes", "paired_eligible", "source",
    "sol_pre_1h_pct", "sol_post_1h_pct", "own_hours", "before_rank_own_hours_pct", "after_rank_own_hours_pct",
    "minutes_after_other_exchange",
  ].join(",");
  const events = getAllEvents();
  const benchmark = getBenchmark();
  const ranks = new Map(computeControls(events).rows.map((r) => [r.slug, r]));
  const prior = priorListings(events);
  const rows = events.map((event) => {
    const rank = ranks.get(event.slug);
    const earlier = prior.get(event.slug);
    const baseline = describeBaselineCandle(event);
    const { pre_1h, post_1h, post_6h } = event.returns;
    return [
      event.symbol, eventExchange(event), event.t, event.mint, event.pool.address,
      pre_1h, post_1h, post_6h,
      event.pre_hour?.buy_usd, event.first_minute?.usd, buildEventUrl(event.slug, origin),
      baseline ? new Date(baseline.closeSec * 1000).toISOString() : null,
      returnCandleSpan(event, "pre_1h")?.minutes, returnCandleSpan(event, "post_1h")?.minutes,
      Number.isFinite(pre_1h) && Number.isFinite(post_1h) ? "yes" : "no",
      // The archived notice that defines T. Prices and buys come from CoinGecko for the listed pool and mint.
      event.notice_url,
      benchmark[event.slug]?.sol_pre_1h, benchmark[event.slug]?.sol_post_1h,
      rank?.count, rank?.before ? Math.round(rank.before.percentile * 10) / 10 : null, rank ? Math.round(rank.absolute.percentile * 10) / 10 : null,
      earlier ? Math.round((Date.parse(event.t) - Date.parse(earlier.t)) / 60000) : null,
    ].map(cell).join(",");
  });
  return new Response([header, ...rows, ""].join("\r\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="priced-in-listings.csv"',
    },
  });
}
