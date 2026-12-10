import type {
  EventsStats,
  ExcludedNotice,
  ExclusionsData,
  ListingEvent,
} from "./events";

export interface SnapshotManifest {
  version: number;
  complete: boolean;
  built_at: string;
  notice_count: number;
  excluded_count: number;
  included: string[];
}

export function computeStats(events: ListingEvent[]): EventsStats;
export function isNoticeExcluded(
  event: Pick<ListingEvent, "symbol" | "t" | "notice_url">,
  exclusions: ExclusionsData | ExcludedNotice[]
): boolean;
export function shouldPublishFullSnapshot(params: {
  only: boolean;
  failures: unknown[];
}): boolean;
export function loadSnapshotEvents(
  eventsDir: string,
  exclusionsPath: string,
  snapshotPath: string
): ListingEvent[];
