import fs from "node:fs";
import path from "node:path";

export interface EventPool {
  address: string;
  name: string;
  dex: string;
}

export interface EventReturns {
  pre_24h: number;
  pre_1h: number;
  post_1h: number;
  post_6h: number;
}

export interface EventPreHour {
  trades: number;
  buys: number;
  buy_usd: number;
}

export interface EventFirstBuyAfter {
  seconds: number;
  tx: string;
  usd: number;
}

export interface EventCandle {
  t: string | number;
  o: number;
  h: number;
  l: number;
  c: number;
  v?: number;
}

export interface ListingEvent {
  slug: string;
  symbol: string;
  name: string;
  exchange: string;
  t: string;
  notice_url: string;
  mint: string;
  pool: EventPool;
  returns: EventReturns;
  pre_hour: EventPreHour;
  first_buy_after: EventFirstBuyAfter;
  candles: EventCandle[];
}

const EVENTS_DIR = path.join(process.cwd(), "data", "events");

/**
 * Reads and parses all listing event JSON files from `data/events/` at build time.
 * Returns events sorted by notice timestamp descending.
 */
export function getAllEvents(): ListingEvent[] {
  if (!fs.existsSync(EVENTS_DIR)) {
    return [];
  }

  const files = fs
    .readdirSync(EVENTS_DIR)
    .filter((file) => file.endsWith(".json"));

  const events = files.map((file) => {
    const raw = fs.readFileSync(path.join(EVENTS_DIR, file), "utf8");
    return JSON.parse(raw) as ListingEvent;
  });

  return events.sort((a, b) => Date.parse(b.t) - Date.parse(a.t));
}

/**
 * Returns a single listing event matching `slug`, or `undefined` if not found.
 */
export function getEvent(slug: string): ListingEvent | undefined {
  return getAllEvents().find((event) => event.slug === slug);
}
