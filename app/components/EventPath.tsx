import type { MedianPathPoint } from "@/lib/path.mjs";
import { formatSignedPercent } from "@/lib/format";

type Series = { label: string; n: number; points: MedianPathPoint[]; cls: string; band: boolean };

/** Median price path around detection, % from the price at T, for each group, with a 95% bootstrap band where the group is big enough. */
export function EventPath({ series }: { series: Series[] }) {
  const w = 720, h = 280, left = 48, right = 16, top = 16, bottom = 34;
  const all = series.flatMap((s) => s.points.flatMap((p) => (s.band ? [p.low, p.high, p.median] : [p.median]))).filter((v): v is number => v != null);
  const lo = Math.min(-5, Math.floor(Math.min(...all) / 10) * 10);
  const hi = Math.max(10, Math.ceil(Math.max(...all) / 10) * 10);
  const ms = series[0]?.points.map((p) => p.m) ?? [];
  const m0 = Math.min(...ms), m1 = Math.max(...ms);
  const x = (m: number) => left + ((m - m0) / (m1 - m0)) * (w - left - right);
  const y = (v: number) => top + ((hi - v) / (hi - lo)) * (h - top - bottom);
  const line = (pts: MedianPathPoint[]) =>
    pts.filter((p) => p.median != null).map((p, i) => `${i ? "L" : "M"}${x(p.m).toFixed(1)} ${y(p.median!).toFixed(1)}`).join(" ");
  const area = (pts: MedianPathPoint[]) => {
    const ok = pts.filter((p) => p.low != null && p.high != null);
    if (ok.length < 2) return "";
    return ok.map((p, i) => `${i ? "L" : "M"}${x(p.m).toFixed(1)} ${y(p.high!).toFixed(1)}`).join(" ") +
      " " + [...ok].reverse().map((p) => `L${x(p.m).toFixed(1)} ${y(p.low!).toFixed(1)}`).join(" ") + " Z";
  };
  const ticks: number[] = [];
  for (let v = lo; v <= hi; v += 10) ticks.push(v);
  const at = (s: Series, m: number) => s.points.find((p) => p.m === m)?.median ?? null;
  const summary = series.map((s) => `${s.label} (${s.n}): ${formatSignedPercent(at(s, -60))} at one hour before, ${formatSignedPercent(at(s, 5))} five minutes after, ${formatSignedPercent(at(s, 60))} one hour after, all relative to the price at detection`).join(". ");
  return (
    <figure className="event-path">
      <svg className="art path-art" viewBox={`0 0 ${w} ${h}`} role="img" aria-label={`Median price path around detection. ${summary}.`}>
        {ticks.map((v) => (
          <g key={v}>
            <line x1={left} x2={w - right} y1={y(v)} y2={y(v)} className={v === 0 ? "path-zero" : "path-grid"} />
            <text x={left - 8} y={y(v) + 4} textAnchor="end" className="path-label">{v > 0 ? `+${v}` : v}%</text>
          </g>
        ))}
        {[-120, -60, 0, 60, 120].filter((m) => m >= m0 && m <= m1).map((m) => (
          <text key={m} x={x(m)} y={h - 10} textAnchor="middle" className={m === 0 ? "path-label path-t" : "path-label"}>{m === 0 ? "T" : `${m > 0 ? "+" : "−"}${Math.abs(m) / 60}h`}</text>
        ))}
        <line x1={x(0)} x2={x(0)} y1={top - 6} y2={h - bottom} className="path-tline" />
        {series.map((s) => (
          <g key={s.label} className={s.cls}>
            {s.band && <path d={area(s.points)} className="path-band" />}
            <path d={line(s.points)} className="path-line" />
          </g>
        ))}
      </svg>
      <figcaption>
        {series.map((s) => (
          <span key={s.label} className={`path-key ${s.cls}`}><i aria-hidden="true" /> {s.label}, {s.n} events{s.band ? ", with 95% range" : ""}</span>
        ))}
        <span>Median of each event&apos;s price as a % change from its own price at detection, five-minute closes.</span>
      </figcaption>
    </figure>
  );
}
