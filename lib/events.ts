import fs from "node:fs";
import path from "node:path";
import { computeStats, loadSnapshotEvents } from "./snapshot.mjs";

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
  trades_windows?: Record<"pre" | "post", { error: number | string | null; truncated: boolean; complete: boolean }>;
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
  medianPost1hAll: number | null;
  pre1hCount: number;
  post1hCount: number;
  movedMoreBefore: number;
  comparableCount: number;
  totalFirstMinuteUsd: number;
}

const EVENTS_DIR = path.join(process.cwd(), "data", "events");
const EXCLUSIONS_PATH = path.join(process.cwd(), "data", "exclusions.json");
const SNAPSHOT_PATH = path.join(process.cwd(), "data", "snapshot.json");

/**
 * Reads and parses all listing event JSON files listed in `data/snapshot.json` at build time,
 * filtering out any event matching `data/exclusions.json`.
 * Returns events sorted by archive detection timestamp descending.
 */
export function getAllEvents(): ListingEvent[] {
  return loadSnapshotEvents(EVENTS_DIR, EXCLUSIONS_PATH, SNAPSHOT_PATH);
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
 * Computes aggregate statistics across listing events (paired pre/post medians).
 */
export function getStats(events: ListingEvent[]): EventsStats {
  return computeStats(events);
}

/** The exchange whose notices form the primary study. Other exchanges are an out-of-sample replication. */
export const PRIMARY_EXCHANGE = "Upbit";

export const eventExchange = (event: Pick<ListingEvent, "exchange">) => event.exchange || PRIMARY_EXCHANGE;

/** Events from the primary study only: the hero, headline card and share cards use these, unchanged by added exchanges. */
export function getPrimaryEvents(): ListingEvent[] {
  return getAllEvents().filter((event) => eventExchange(event) === PRIMARY_EXCHANGE);
}

/** Archived notice counts per exchange, from data/notices.<exchange>.json. */
export function getNoticeCounts(): Record<string, number> {
  const dir = path.join(process.cwd(), "data");
  const names: Record<string, string> = { upbit: "Upbit", bithumb: "Bithumb", binance: "Binance" };
  const counts: Record<string, number> = {};
  // Primary exchange first, then the rest alphabetically.
  const files = fs.readdirSync(dir).sort((a, b) => (a === "notices.upbit.json" ? -1 : b === "notices.upbit.json" ? 1 : a.localeCompare(b)));
  for (const file of files) {
    const m = /^notices\.([a-z]+)\.json$/.exec(file);
    if (!m) continue;
    counts[names[m[1]] ?? m[1]] = (JSON.parse(fs.readFileSync(path.join(dir, file), "utf8")) as unknown[]).length;
  }
  return counts;
}

export interface BenchmarkEntry { sol_pre_1h: number | null; sol_post_1h: number | null; points?: number }

/** SOL's USD return over each event's own cutoffs (data/benchmark.json), keyed by slug; empty until a build adds it. */
export function getBenchmark(): Record<string, BenchmarkEntry> {
  const file = path.join(process.cwd(), "data", "benchmark.json");
  if (!fs.existsSync(file)) return {};
  return (JSON.parse(fs.readFileSync(file, "utf8")) as { events?: Record<string, BenchmarkEntry> }).events ?? {};
}
