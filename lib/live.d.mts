export const SETTLE_SECONDS: number;
export const MARKET_GRACE_SECONDS: number;
export const DAILY_REBUILD_UTC: { hour: number; minute: number };

export interface PendingNotice {
  ticker: string;
  t: string;
  source: string | null;
  status?: "waiting" | "retry";
  available_after: string | null;
  reason: string;
}

export type BuildSource = "scheduled" | "manual";

export interface RunInfo {
  mode: string;
  automated: boolean;
  trigger: string;
  source?: BuildSource;
}

export interface DatasetSnapshot {
  built_at?: string;
  notice_count?: number;
  excluded_count?: number;
  included?: string[];
  baseline?: { built_at: string; notice_count: number; excluded_count: number; included: string[] };
  pending?: PendingNotice[];
  run?: RunInfo;
}

export interface DatasetStatus {
  builtAt: string | null;
  builtAtText: string;
  automated: boolean;
  buildSource: BuildSource;
  screened: number;
  daily: boolean;
  nextRunText: string | null;
  baselineDateText: string | null;
  newNotices: number;
  newEvents: string[];
  newExcluded: number;
  pending: (PendingNotice & { availableAfterText: string })[];
}

export function buildRunInfo(mode: string, env?: Record<string, string | undefined>): RunInfo & { source: BuildSource };
export function noticeSource(n: unknown, base?: string): string | null;
export function availableAfter(n: { t?: string }, settle?: number): number | null;
export function nextDailyRun(iso: string, at?: { hour: number; minute: number }): string | null;
export function formatUtc(iso: string, opts?: { time?: boolean }): string;
export function describeDataset(snapshot: DatasetSnapshot): DatasetStatus;
