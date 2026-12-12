import { getAllEvents } from "@/lib/events";
import { buildEventUrl, resolveSiteOrigin } from "@/lib/share.mjs";

export const dynamic = "force-static";

function cell(value: number | string | null | undefined) {
  if (value == null) return "";
  if (typeof value === "number") return Number.isFinite(value) ? String(value) : "";
  const safe = /^[\s]*[=+@-]/.test(value) ? "'" + value : value;
  return '"' + safe.replaceAll('"', '""') + '"';
}

export function GET() {
  const rows = getAllEvents().map((event) => [
    event.symbol, event.t, event.mint, event.pool.address,
    event.returns.pre_1h, event.returns.post_1h, event.returns.post_6h,
    event.pre_hour?.buy_usd, event.first_minute?.usd,
    buildEventUrl(event.slug, resolveSiteOrigin()),
  ].map(cell).join(","));
  const header = "symbol,detected_utc,solana_mint,pool,pre_1h_pct,post_1h_pct,post_6h_pct,pre_hour_buys_usd,detection_minute_buys_usd,event_url";
  return new Response([header, ...rows, ""].join("\r\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="priced-in-upbit.csv"',
    },
  });
}
