import { TraceCursor } from "./TraceCursor";
import type { ListingEvent } from "@/lib/events";
import { closeSegments } from "@/lib/trace.mjs";

// Plot completed candles at their close times. Leave gaps across missing intervals.
export function PriceTrace({ event, mini = false }: { event: ListingEvent; mini?: boolean }) {
  const id = (mini ? "mini-" : "trace-") + event.slug;
  const detection = Date.parse(event.t) / 1000;
  const span = 7200;
  const candles = event.candles
    .map(([open, , , , close]) => ({ time: open + 300, close }))
    .filter(({ time }) => Math.abs(time - detection) <= span);
  if (!candles.length) return <p>No five-minute candles in this window.</p>;

  const closes = candles.map(({ close }) => close);
  const min = Math.min(...closes);
  const max = Math.max(...closes);
  const range = max - min || 1;
  const points = candles.map(({ time, close }) => ({
    time, close,
    x: +((time - detection + span) / (2 * span) * 580).toFixed(2),
    y: +(214 - (close - min) / range * 184).toFixed(2),
  }));
  const segments = closeSegments(points);
  const chart = (
    <svg className="price-trace" viewBox="0 0 580 240" preserveAspectRatio="none" role="img"
      aria-label={`${event.name} five-minute closes from two hours before to two hours after archive detection. Low $${min.toPrecision(4)}, high $${max.toPrecision(4)}. Gaps indicate missing candles.`}>
      <defs>
        <linearGradient id={id} x2="0%" y2="100%">
          <stop stopColor="currentColor" stopOpacity=".25" />
          <stop offset="1" stopColor="currentColor" stopOpacity=".025" />
        </linearGradient>
        <clipPath id={id + "-sweep"}><rect className="trace-reveal" x="-6" y="0" width="592" height="240" /></clipPath>
      </defs>
      {/* A permanent ink line keeps the plot legible throughout the animated accent. */}
      {segments.map(({ first, last, path }) => (
        <g key={first.time}>
          <path d={path} fill="none" stroke="currentColor" strokeOpacity={mini ? .85 : .55} strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
          <g clipPath={`url(#${id}-sweep)`}>
            <path d={`${path} V240 H${first.x} Z`} fill={`url(#${id})`} />
            <path d={path} fill="none" stroke="currentColor" strokeWidth={mini ? 1.5 : 2.6} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
          </g>
          {first === last && <circle cx={first.x} cy={first.y} r={mini ? 6 : 3.5} fill="currentColor" />}
        </g>
      ))}
    </svg>
  );
  if (mini) return <div className="spark">{chart}</div>;
  const last = points[points.length - 1];
  return (
    <div className="trace-wrap">
      <div className="trace-grid">
        <div className="price-axis" aria-hidden="true">
          {[0, 60, 120, 180, 240].map(y => (
            <span key={y}>${(min + (214 - y) / 184 * range).toPrecision(3)}</span>
          ))}
        </div>
        {chart}
        <span className="trace-end" style={{ left: last.x / 580 * 100 + "%", top: last.y / 240 * 100 + "%" }} />
        <span className="trace-detection"><b>Notice detected</b></span>
        <TraceCursor closes={points} detection={detection} />
      </div>
      <div className="case-scale"><span>−2h</span><span>−1h</span><span>T</span><span>+1h</span><span>+2h</span></div>
    </div>
  );
}
