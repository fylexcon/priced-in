export interface Benchmark { sol_pre_1h: number | null; sol_post_1h: number | null }
export function priceAtOrBefore(points: [number, number][], sec: number, maxAgeSec?: number): number | null;
export function benchmarkReturns(event: { t: string; returns: { pre_1h: number | null; post_1h: number | null; candle_used?: Record<string, number | null> } }, points: [number, number][]): Benchmark;
export function marketAdjusted<T extends { slug: string; returns: { pre_1h: number | null; post_1h: number | null } }>(events: T[], benchmark: Record<string, Benchmark> | null | undefined): T[];
