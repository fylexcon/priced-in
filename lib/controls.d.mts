import type { EventCandle, ListingEvent } from "./events";

export const MIN_CONTROLS: number;
export function controlReturns(candles: EventCandle[], T: number): number[];

type Rank = { below: number; percentile: number; above90: boolean; above95: boolean };
type Totals = { above90: number; above95: number };
type Pool = { slug: string; symbol: string; count: number };

export function computeControls(events: Pick<ListingEvent, "slug" | "symbol" | "t" | "candles">[]): {
  rows: (Pool & { after: number; signed: Rank; absolute: Rank; before: Rank | null })[];
  excluded: (Pool & { reason: string })[];
  windows: number;
  medianAbsoluteControl: number | null;
  medianAbsoluteAfter: number | null;
  signed: Totals;
  absolute: Totals;
};
