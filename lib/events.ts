import fs from "node:fs";
import path from "node:path";

export interface EventPool {
  address: string;
  name: string;
  dex: string;
  pre24h_volume_usd: number;
}

export interface EventReturns {
  price_before: number | null;
  pre_24h: number | null;
  pre_1h: number | null;
  post_1h: number | null;
  post_6h: number | null;
  /** open time of the 5-min candle behind each price, for checking */
  candle_used?: Record<string, number | null>;
}

export interface EventBuyer {
  wallet: string;
  usd: number;
  txs: string[];
}

export interface EventPreHour {
  trades: number;
  /** txs that bought and sold the same amount (routing / round trips) */
  flat?: number;
  buys: number;
  buy_usd: number;
  buyers: EventBuyer[];
}

/** The first block second after T with a buy. Order inside a block second is unknown, so this is a group. */
export interface EventFirstBuyAfter {
  seconds: number;
  buys: number;
  usd: number;
  tx: string;
  wallet: string;
}

export interface EventFirstMinute {
  buys: number;
  usd: number;
  same_second_usd: number;
}

/**
 * 5-minute OHLCV candle tuple:
 * [openTs_unix_seconds, open, high, low, close, volume_usd]
 */
export type EventCandle = [number, number, number, number, number, number];

export interface ListingEvent {
  slug: string;
  symbol: string;
  name: string;
  coin_id: string;
  exchange: string;
  t: string;
  notice_detected_utc: string;
  notice_url: string;
  mint: string;
  native_chain: string;
  bridged: boolean;
  pool: EventPool;
  pool_candidates: EventPool[];
  ambiguous_symbol?: boolean;
  returns: EventReturns;
  /** null when the pre-notice trade window could not be fetched completely */
  pre_hour: EventPreHour | null;
  /** buys in the block second containing T: cannot be ordered against the notice */
  notice_second: { buys: number; usd: number } | null;
  first_buy_after: EventFirstBuyAfter | null;
  first_minute: EventFirstMinute | null;
  trades_windows?: Record<"pre" | "post", { error: number | null; truncated: boolean; complete: boolean }>;
  /** key txs re-checked on Solana via getTransaction at build time */
  rpc_checks?: { role: string; tx: string; slot?: number; block_time?: number; ok?: boolean; error?: string; block_time_matches: boolean | null; signer_matches_sender: boolean | null }[];
  trades_pages?: number;
  trades_usd_missing?: number;
  trades_skipped_legs?: number;
  candles: EventCandle[];
  built_at?: string;
}

export interface ExcludedNotice {
  ticker?: string;
  t?: string;
  source?: string;
  reason: string;
  coin_id?: string;
  mint?: string;
  pool?: string;
  pre24h_volume_usd?: number;
}

export interface ExclusionsRules {
  exchange: string;
  notice_type: string;
  min_pre24h_pool_volume_usd: number;
  pre_window_s: number;
  post_scan_s: number;
  stable_categories: string[];
}

export interface ExclusionsData {
  rules: ExclusionsRules;
  excluded: ExcludedNotice[];
}

export interface EventsStats {
  count: number;
  medianPre1h: number | null;
  medianPost1h: number | null;
  movedMoreBefore: number;
  comparableCount: number;
  totalFirstMinuteUsd: number;
}

const EVENTS_DIR = path.join(process.cwd(), "data", "events");
const EXCLUSIONS_PATH = path.join(process.cwd(), "data", "exclusions.json");

function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) {
    return sorted[mid];
  }
  return (sorted[mid - 1] + sorted[mid]) / 2;
}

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

/**
 * Reads `data/exclusions.json` at build time.
 */
export function getExclusions(): ExclusionsData {
  if (!fs.existsSync(EXCLUSIONS_PATH)) {
    return {
      rules: {
        exchange: "Upbit",
        notice_type: "Spot Listing",
        min_pre24h_pool_volume_usd: 1000,
        pre_window_s: 3600,
        post_scan_s: 300,
        stable_categories: [],
      },
      excluded: [],
    };
  }
  const raw = fs.readFileSync(EXCLUSIONS_PATH, "utf8");
  return JSON.parse(raw) as ExclusionsData;
}

/**
 * Computes aggregate statistics across listing events.
 */
export function getStats(events: ListingEvent[]): EventsStats {
  const pre1hValues = events
    .map((e) => e.returns.pre_1h)
    .filter((v): v is number => typeof v === "number" && !Number.isNaN(v));

  const post1hValues = events
    .map((e) => e.returns.post_1h)
    .filter((v): v is number => typeof v === "number" && !Number.isNaN(v));

  let movedMoreBefore = 0;
  let comparableCount = 0;
  for (const event of events) {
    const pre = event.returns.pre_1h;
    const post = event.returns.post_1h;
    if (
      typeof pre === "number" &&
      !Number.isNaN(pre) &&
      typeof post === "number" &&
      !Number.isNaN(post)
    ) {
      comparableCount += 1;
      if (Math.abs(pre) > Math.abs(post)) {
        movedMoreBefore += 1;
      }
    }
  }

  const totalFirstMinuteUsd = events.reduce((sum, event) => {
    const usd = event.first_minute?.usd;
    return sum + (typeof usd === "number" && !Number.isNaN(usd) ? usd : 0);
  }, 0);

  return {
    count: events.length,
    medianPre1h: median(pre1hValues),
    medianPost1h: median(post1hValues),
    movedMoreBefore,
    comparableCount,
    totalFirstMinuteUsd,
  };
}
