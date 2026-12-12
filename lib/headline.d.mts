import type { ListingEvent } from "./events";

export interface DatasetHeadline {
  pairs: number;
  after: number;
  before: number;
  events: number;
  preText: string;
  postText: string;
  claim: string;
  shareText: string;
}

export function buildHeadline(events: Pick<ListingEvent, "returns">[]): DatasetHeadline;
