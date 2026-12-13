export interface PathPoint { m: number; v: number | null }
export interface MedianPathPoint { m: number; n: number; median: number | null; low: number | null; high: number | null }
type PathOptions = { from?: number; to?: number; step?: number };
export function eventPath(candles: number[][], T: number, options?: PathOptions): PathPoint[];
export function medianPath(events: { t: string; candles: number[][] }[], options?: PathOptions & { iterations?: number; seed?: number; minN?: number; band?: boolean }): MedianPathPoint[];
export interface LeadInRow { slug: string; symbol: string; into: number; next: number }
export function leadIn(events: { slug: string; symbol: string; t: string; candles: number[][] }[], options?: { minutes?: number; after?: number }): LeadInRow[];
