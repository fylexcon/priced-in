// A close is known only at the end of its candle. Never slope a price
// backwards across the notice or interpolate across absent candles.
export function closeSegments(points, step = 300) {
  const segments = [];
  for (const point of points) {
    const current = segments.at(-1);
    if (!current || point.time - current.at(-1).time > step) {
      segments.push([point]);
    } else {
      current.push(point);
    }
  }
  return segments.map((samples) => {
    const first = samples[0];
    const last = samples.at(-1);
    const path = samples.slice(1).reduce(
      (path, point) => path + " H" + point.x + " V" + point.y,
      "M" + first.x + " " + first.y,
    );
    return { first, last, path };
  });
}
