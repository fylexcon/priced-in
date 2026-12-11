import type { CSSProperties } from "react";
import { formatSignedPercent } from "@/lib/format";
import type { EventTableRow } from "../components/EventsTable";

export function PairedReturnsChart({ rows }: { rows: EventTableRow[] }) {
  const paired = rows.flatMap(({ symbol, pre_1h, post_1h }) =>
    pre_1h === null || post_1h === null ? [] : [{ symbol, pre: pre_1h, post: post_1h }]
  );
  if (!paired.length) return null;

  const returns = paired.flatMap(({ pre, post }) => [pre, post]);
  const low = Math.min(0, ...returns);
  const high = Math.max(0, ...returns);
  const scale = (value: number) => 10 + 580 * (value - low) / (high - low || 1);
  const height = 12 + paired.length * 11;

  return (
    <section className="section" aria-labelledby="paired-returns-title">
      <div className="section-head"><h2 id="paired-returns-title">Paired one-hour returns</h2></div>
      <figure className="paired-chart">
        <figcaption>Each line connects one event’s returns before and after archive detection. Exact values are in the table above.</figcaption>
        <div className="paired-chart-scale">
          <svg className="paired-plot" viewBox={`0 0 600 ${height}`} role="img" aria-label={`Paired returns for ${paired.length} events on a shared scale`}>
            <line className="paired-zero" x1={scale(0)} x2={scale(0)} y1="0" y2={height} stroke="#766787" strokeDasharray="3 4" />
            {paired.map(({ symbol, pre, post }, index) => {
              const y = 10 + index * 11;
              return (
                <g key={symbol} className="paired-row" style={{ "--i": index } as CSSProperties}>
                  <title>{`${symbol}: ${formatSignedPercent(pre)} before, ${formatSignedPercent(post)} after`}</title>
                  <line className="paired-link" x1={scale(pre)} x2={scale(post)} y1={y} y2={y} stroke="#796493" pathLength="1" />
                  <circle className="paired-pre" cx={scale(pre)} cy={y} r="3" fill="#dcd3e7" />
                  <circle className="paired-post" cx={scale(post)} cy={y} r="3" fill="#c1a7ff" />
                </g>
              );
            })}
          </svg>
          <div className="paired-axis-labels"><span>{formatSignedPercent(low)}</span><span>{formatSignedPercent(high)}</span></div>
        </div>
        <p className="paired-legend"><span>1h before</span><span>1h after</span></p>
      </figure>
    </section>
  );
}
