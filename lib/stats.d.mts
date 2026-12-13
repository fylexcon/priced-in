export interface SignTestResult { n: number; wins: number; oneSided: number | null; twoSided: number | null; }
export interface MedianCI { median: number | null; low: number | null; high: number | null; n: number; }
export interface PairedInference { pairs: number; after: number; before: number; sign: SignTestResult; pre: MedianCI; post: MedianCI; sizeGap: MedianCI; }
interface ReturnsLike { slug: string; t: string; mint?: string; exchange?: string; returns: { pre_1h: number | null; post_1h: number | null } }
export function signTest(wins: number, losses: number): SignTestResult;
export function median(values: number[]): number | null;
export function bootstrapMedianCI(values: number[], options?: { iterations?: number; level?: number; seed?: number }): MedianCI;
export function pairedInference(events: ReturnsLike[]): PairedInference;
export function priorListings<T extends ReturnsLike>(events: T[]): Map<string, T>;
export interface PlaceboResult { n: number; hits: number; expected: number; p: number | null; level: number; }
export function placeboTest(rows: { count: number; below: number }[], level?: number): PlaceboResult;
