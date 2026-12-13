import type { ListingEvent } from "./events";

export type DominantSide = "after" | "before" | "tie";

export interface DroppedHeadlineEvent {
  slug: string;
  symbol: string;
  name: string;
  headlinePreSpanMinutes: number | null;
  headlinePostSpanMinutes: number | null;
}

export interface FlippedSensitivityEvent {
  slug: string;
  symbol: string;
  name: string;
  headlinePre: number;
  headlinePost: number;
  exactPre: number;
  exactPost: number;
  headlineSide: DominantSide | null;
  exactSide: DominantSide | null;
}

export interface RecomputedSensitivityEvent {
  slug: string;
  symbol: string;
  name: string;
  headlinePre: number;
  headlinePost: number;
  exactPre: number;
  exactPost: number;
  headlinePreSpanMinutes: number | null;
  headlinePostSpanMinutes: number | null;
  exactSide: DominantSide | null;
}

export interface ExactHourCheckSummary {
  pairs: number;
  after: number;
  before: number;
  ties: number;
  medianPre1h: number | null;
  medianPost1h: number | null;
  preText: string;
  postText: string;
  beforeSymbols: string[];
  droppedFromHeadline: DroppedHeadlineEvent[];
  flipped: FlippedSensitivityEvent[];
  recomputed: RecomputedSensitivityEvent[];
}

export interface ExactHourSensitivity {
  strict: ExactHourCheckSummary;
  baselineCentered: ExactHourCheckSummary;
}

export function computeExactHourSensitivity(
  events: Pick<ListingEvent, "slug" | "symbol" | "name" | "t" | "candles">[]
): ExactHourSensitivity;
