type Close = { x: number; y: number; time: number };
export function closeSegments(points: Close[], step?: number): { first: Close; last: Close; path: string }[];
