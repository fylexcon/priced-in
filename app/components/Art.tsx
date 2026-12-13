import type { ListingEvent } from "@/lib/events";

// Generative section art. Every shape is drawn from the study's own numbers; nothing here is decorative noise.

const mag = (r: number | null | undefined) => (r == null ? 0 : Math.sign(r) * Math.log10(1 + Math.abs(r) * 100));
const byTime = (events: ListingEvent[]) => [...events].sort((a, b) => Date.parse(a.t) - Date.parse(b.t));

/** One stroke per event: the hour after rises above the line, the hour before hangs below it. */
export function TideBand({ events }: { events: ListingEvent[] }) {
  const list = byTime(events);
  const w = 1200, mid = 70, step = w / (list.length + 1);
  const peak = Math.max(1, ...list.flatMap((e) => [Math.abs(mag(e.returns.post_1h)), Math.abs(mag(e.returns.pre_1h))]));
  const scale = 58 / peak;
  return (
    <figure className="art art-tide">
      <svg viewBox={`0 0 ${w} 140`} preserveAspectRatio="none" aria-hidden="true">
        <line x1="0" x2={w} y1={mid} y2={mid} className="art-axis" />
        {list.map((e, i) => {
          const x = step * (i + 1);
          const up = mag(e.returns.post_1h) * scale;
          const down = mag(e.returns.pre_1h) * scale;
          return (
            <g key={e.slug}>
              {Array.from({ length: 5 }, (_, k) => (
                <line key={k} x1={x + (k - 2) * 5} x2={x + (k - 2) * 5} y1={mid} y2={mid - up * (1 - Math.abs(k - 2) * 0.22)} className={up >= 0 ? "art-after" : "art-after neg"} opacity={1 - Math.abs(k - 2) * 0.3} />
              ))}
              <line x1={x} x2={x} y1={mid} y2={mid - down} className="art-before" />
              <circle cx={x} cy={mid - up} r="3.4" className="art-after-dot" />
            </g>
          );
        })}
      </svg>
      <figcaption>Each stroke is one event in time order: the 1h-after return rises above the line, the 1h-before return hangs below.</figcaption>
    </figure>
  );
}

/** Exact-hour check as a row of beads. */
export function ExactBeads({ after, pairs, dropped }: { after: number; pairs: number; dropped: number }) {
  const total = pairs + dropped;
  return (
    <svg className="art art-beads" viewBox={`0 0 ${total * 22} 22`} aria-hidden="true">
      {Array.from({ length: total }, (_, i) => (
        <circle key={i} cx={11 + i * 22} cy="11" r="7" className={i < after ? "bead on" : i < pairs ? "bead off" : "bead missing"} />
      ))}
    </svg>
  );
}

/** Every archived notice as a dot; eligible events glow, paired events are filled. */
export function NoticeField({ notices, eligible, paired }: { notices: number; eligible: number; paired: number }) {
  const cols = 37, gap = 14;
  const rows = Math.ceil(notices / cols);
  return (
    <svg className="art art-field" viewBox={`0 0 ${cols * gap} ${rows * gap}`} aria-hidden="true">
      {Array.from({ length: notices }, (_, i) => {
        const x = (i % cols) * gap + gap / 2, y = Math.floor(i / cols) * gap + gap / 2;
        const cls = i < paired ? "dot paired" : i < eligible ? "dot eligible" : "dot";
        return <circle key={i} cx={x} cy={y} r={i < eligible ? 4.2 : 2} className={cls} />;
      })}
    </svg>
  );
}

/** One event's closes drawn as echoing contour lines, cut by the three measurement cutoffs. */
export function WindowEcho({ event }: { event?: ListingEvent }) {
  if (!event) return null;
  const t = Date.parse(event.t) / 1000, span = 5400, w = 1200, h = 160;
  const pts = event.candles
    .map(([open, , , , close]) => ({ time: open + 300, close }))
    .filter(({ time }) => Math.abs(time - t) <= span);
  if (pts.length < 2) return null;
  const closes = pts.map((p) => p.close);
  const min = Math.min(...closes), range = Math.max(...closes) - min || 1;
  const path = (off: number) => pts.map((p, i) => `${i ? "L" : "M"}${(((p.time - t + span) / (2 * span)) * w).toFixed(1)},${(h - 22 - ((p.close - min) / range) * (h - 50) + off).toFixed(1)}`).join("");
  const xAt = (s: number) => ((s + span) / (2 * span)) * w;
  return (
    <svg className="art art-echo" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" aria-hidden="true">
      {[18, 12, 6].map((o) => <path key={o} d={path(o)} className="echo-line" opacity={0.18 + (18 - o) / 60} />)}
      <path d={path(0)} className="echo-main" />
      {[-3600, 0, 3600].map((s) => <line key={s} x1={xAt(s)} x2={xAt(s)} y1="0" y2={h} className={s === 0 ? "echo-cut now" : "echo-cut"} />)}
    </svg>
  );
}

/** Before and after as two arcs whose sweep follows the size of each return. */
export function ReturnArcs({ pre, post }: { pre: number | null; post: number | null }) {
  const peak = Math.max(Math.abs(mag(pre)), Math.abs(mag(post)), 0.01);
  const arc = (r: number, v: number | null) => {
    const a = Math.max(0.04, Math.abs(mag(v)) / peak) * Math.PI;
    return `M${100 - r},100 A${r},${r} 0 0 1 ${(100 - r * Math.cos(a)).toFixed(2)},${(100 - r * Math.sin(a)).toFixed(2)}`;
  };
  return (
    <svg className="art art-arcs" viewBox="0 0 200 104" aria-hidden="true">
      {[86, 78, 70].map((r) => <path key={r} d={arc(r, post)} className="arc-after" opacity={r === 86 ? 1 : 0.35} />)}
      {[56, 50].map((r) => <path key={r} d={arc(r, pre)} className="arc-before" opacity={r === 56 ? 1 : 0.4} />)}
      <line x1="6" x2="194" y1="100.5" y2="100.5" className="art-axis" />
    </svg>
  );
}

/** The CSV as a weave: one row per event, one cell per field; hollow cells are the empty CSV cells. */
export function DataWeave({ events }: { events: ListingEvent[] }) {
  const list = byTime(events);
  const cols: [string, (e: ListingEvent) => unknown][] = [
    ["pre_24h", (e) => e.returns.pre_24h], ["pre_1h", (e) => e.returns.pre_1h], ["price_before", (e) => e.returns.price_before],
    ["post_1h", (e) => e.returns.post_1h], ["post_6h", (e) => e.returns.post_6h], ["pre_hour", (e) => e.pre_hour],
    ["first_minute", (e) => e.first_minute], ["notice_second", (e) => e.notice_second], ["first_buy_after", (e) => e.first_buy_after],
  ];
  const cell = 16;
  return (
    <svg className="art art-weave" viewBox={`0 0 ${cols.length * cell} ${list.length * cell}`} aria-hidden="true">
      {list.map((e, r) => cols.map(([key, get], c) => {
        const has = get(e) != null;
        return <rect key={`${e.slug}-${key}`} x={c * cell + 2} y={r * cell + 2} width={cell - 4} height={cell - 4} rx="2" className={has ? "weave on" : "weave off"} />;
      }))}
    </svg>
  );
}

/** A small glyph derived from an endpoint path, so each endpoint gets its own mark. */
export function PathGlyph({ path }: { path: string }) {
  let seed = 0;
  for (const ch of path) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
  const spokes = 5 + (seed % 5);
  return (
    <svg className="art art-glyph" viewBox="0 0 40 40" aria-hidden="true">
      <circle cx="20" cy="20" r="17" className="glyph-ring" />
      {Array.from({ length: spokes }, (_, i) => {
        const a = (i / spokes) * Math.PI * 2 + (seed % 7);
        const len = 6 + ((seed >> (i * 3)) % 9);
        return <line key={i} x1="20" y1="20" x2={(20 + Math.cos(a) * len).toFixed(2)} y2={(20 + Math.sin(a) * len).toFixed(2)} className="glyph-spoke" />;
      })}
    </svg>
  );
}

/** Stacked contour lines whose ridges follow every event's 1h-after return. */
export function Contours({ events, lines = 6, className = "" }: { events: ListingEvent[]; lines?: number; className?: string }) {
  const vals = byTime(events).map((e) => mag(e.returns.post_1h));
  if (!vals.length) return null;
  const peak = Math.max(1, ...vals.map(Math.abs));
  const w = 1200, h = 120, n = 120;
  const ridge = (x: number) => vals.reduce((s, v, i) => {
    const cx = ((i + 0.5) / vals.length) * w;
    return s + (v / peak) * Math.exp(-((x - cx) ** 2) / (2 * 38 ** 2));
  }, 0);
  return (
    <svg className={`art art-contours ${className}`} viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" aria-hidden="true">
      {Array.from({ length: lines }, (_, k) => {
        const base = 22 + k * ((h - 30) / lines), amp = 26 - k * 3;
        const d = Array.from({ length: n + 1 }, (_, i) => {
          const x = (i / n) * w;
          return `${i ? "L" : "M"}${x.toFixed(1)},${(base + 14 - ridge(x) * amp).toFixed(1)}`;
        }).join("");
        return <path key={k} d={d} className="contour" opacity={0.85 - k * 0.11} />;
      })}
    </svg>
  );
}
