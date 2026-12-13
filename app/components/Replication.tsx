import Link from "next/link";
import type { ListingEvent } from "@/lib/events";
import { pairedInference, priorListings, type PairedInference } from "@/lib/stats.mjs";
import { formatSignedPercent } from "@/lib/format";
import { marketAdjusted } from "@/lib/benchmark.mjs";
import type { BenchmarkEntry } from "@/lib/events";

const exchangeOf = (e: ListingEvent) => e.exchange || "Upbit";
const pText = (p: number | null) => (p == null ? "n/a" : p < 0.001 ? "< 0.001" : p.toFixed(3));
/** Signed log scale so a −2% move and a +150% move fit on one axis. */
const slog = (v: number) => Math.sign(v) * Math.log10(1 + Math.abs(v));
/** A follow-on notice within this many minutes of the first one has the first notice's move inside its own "before" hour. */
const SAME_HOUR_MINUTES = 60;

type Row = { name: string; note?: string; inf: PairedInference; total?: boolean };

/** Below this many pairs a bootstrap range says little, so none is drawn or printed. */
const MIN_RANGE_N = 5;

/** One group's paired events as beads, and its median ranges drawn as two whiskers on a shared log axis. */
function RowArt({ inf, domain }: { inf: PairedInference; domain: [number, number] }) {
  const w = 360, h = 64, axisY = 44;
  const [lo, hi] = domain;
  const x = (v: number) => 8 + ((slog(v) - lo) / (hi - lo)) * (w - 16);
  const step = Math.min(15, (w - 8) / Math.max(1, inf.pairs));
  const whisker = (ci: PairedInference["pre"], cls: string, dy: number) =>
    ci.low == null || ci.high == null || ci.median == null || ci.n < MIN_RANGE_N ? null : (
      <g className={cls}>
        <line x1={x(ci.low)} x2={x(ci.high)} y1={axisY + dy} y2={axisY + dy} className="rep-band" />
        <circle cx={x(ci.median)} cy={axisY + dy} r="4" className="rep-med" />
      </g>
    );
  return (
    <svg className="art rep-art" viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
      {Array.from({ length: inf.pairs }, (_, i) => (
        <circle key={i} cx={4 + step / 2 + i * step} cy={10} r={Math.max(2.2, step / 2 - 2)}
          className={i < inf.after ? "bead on" : i < inf.after + inf.before ? "bead off" : "bead missing"} />
      ))}
      <line x1={x(0)} x2={x(0)} y1={axisY - 14} y2={h - 2} className="rep-zero" />
      {whisker(inf.pre, "rep-pre", -6)}
      {whisker(inf.post, "rep-post", 6)}
    </svg>
  );
}

function Board({ label, rows }: { label: string; rows: Row[] }) {
  const all = rows.flatMap(({ inf }) => [inf.pre.low, inf.pre.high, inf.post.low, inf.post.high]).filter((v): v is number => typeof v === "number");
  const domain: [number, number] = [Math.min(slog(-1), ...all.map(slog)), Math.max(slog(1), ...all.map(slog))];
  return (
    <div className="rep-table" role="table" aria-label={label}>
      <div className="rep-row rep-head" role="row">
        <span role="columnheader">{label}</span>
        <span role="columnheader">Moved more after</span>
        <span role="columnheader">Sign test p</span>
        <span role="columnheader">Median 1h before</span>
        <span role="columnheader">Median 1h after</span>
        <span role="columnheader" className="rep-art-col"><span className="sr-only">Beads and 95% ranges</span></span>
      </div>
      {rows.map(({ name, note, inf, total }) => (
        <div className={total ? "rep-row rep-total" : "rep-row"} role="row" key={name}>
          <span role="cell" className="rep-name">{name}{note && <small>{note}</small>}</span>
          <span role="cell" data-label="Moved more after"><strong>{inf.after} of {inf.pairs}</strong></span>
          <span role="cell" data-label="Sign test p">{pText(inf.sign.twoSided)}</span>
          <span role="cell" data-label="Median 1h before">{formatSignedPercent(inf.pre.median)}{inf.pre.low != null && inf.pre.n >= MIN_RANGE_N && <small>{formatSignedPercent(inf.pre.low)} to {formatSignedPercent(inf.pre.high)}</small>}</span>
          <span role="cell" data-label="Median 1h after" className="rep-after">{formatSignedPercent(inf.post.median)}{inf.post.low != null && inf.post.n >= MIN_RANGE_N && <small>{formatSignedPercent(inf.post.low)} to {formatSignedPercent(inf.post.high)}</small>}</span>
          <span role="cell" className="rep-art-col"><RowArt inf={inf} domain={domain} /></span>
        </div>
      ))}
    </div>
  );
}

const gapText = (minutes: number) =>
  minutes < 90 ? `${Math.round(minutes)} min later` : minutes < 48 * 60 ? `${Math.round(minutes / 60)} h later` : `${Math.round(minutes / 1440)} days later`;

/** Each token listed on both exchanges: the first notice's hour after, and the follow-on notice's hours before and after. */
function EchoPairs({ pairs }: { pairs: { first: ListingEvent; second: ListingEvent; minutes: number }[] }) {
  const max = Math.max(1, ...pairs.flatMap(({ first, second }) => [first.returns.post_1h, second.returns.pre_1h, second.returns.post_1h].map((v) => Math.abs(v ?? 0))));
  const len = (v: number | null) => (v == null ? 0 : 6 + (slog(Math.abs(v)) / slog(max)) * 54);
  return (
    <ol className="echo-pairs">
      {pairs.map(({ first, second, minutes }) => (
        <li key={second.slug} className={minutes <= SAME_HOUR_MINUTES ? "same-hour" : ""}>
          <svg className="art echo-art" viewBox="0 0 120 70" aria-hidden="true">
            <line x1="4" x2="116" y1="66" y2="66" className="rep-zero" />
            <rect x="12" width="18" y={66 - len(first.returns.post_1h)} height={len(first.returns.post_1h)} className="ep-first" />
            <rect x="62" width="18" y={66 - len(second.returns.pre_1h)} height={len(second.returns.pre_1h)} className="ep-pre" />
            <rect x="86" width="18" y={66 - len(second.returns.post_1h)} height={len(second.returns.post_1h)} className="ep-post" />
            {minutes <= SAME_HOUR_MINUTES && <path d={`M30 ${66 - len(first.returns.post_1h)} C 46 ${66 - len(first.returns.post_1h)}, 50 ${66 - len(second.returns.pre_1h)}, 62 ${66 - len(second.returns.pre_1h)}`} className="ep-link" />}
          </svg>
          <p>
            <Link href={`/e/${second.slug}`}><strong>{second.symbol}</strong></Link>{" "}
            <span>{exchangeOf(first)} then {exchangeOf(second)}, {gapText(minutes)}</span>
          </p>
          <p className="ep-values">
            <span className="ep-first-t">first after {formatSignedPercent(first.returns.post_1h)}</span>
            <span className="ep-pre-t">second before {formatSignedPercent(second.returns.pre_1h)}</span>
            <span className="ep-post-t">second after {formatSignedPercent(second.returns.post_1h)}</span>
          </p>
        </li>
      ))}
    </ol>
  );
}

export function Replication({ events, benchmark = {} }: { events: ListingEvent[]; benchmark?: Record<string, BenchmarkEntry> }) {
  const exchanges = [...new Set(events.map(exchangeOf))].sort((a, b) => (a === "Upbit" ? -1 : b === "Upbit" ? 1 : a.localeCompare(b)));
  if (exchanges.length < 2) return null;
  const prior = priorListings(events);
  const minutesAfter = (e: ListingEvent) => (Date.parse(e.t) - Date.parse(prior.get(e.slug)!.t)) / 60000;
  const firsts = events.filter((e) => !prior.has(e.slug));
  const follows = events.filter((e) => prior.has(e.slug));
  const sameHour = follows.filter((e) => minutesAfter(e) <= SAME_HOUR_MINUTES);
  const later = follows.filter((e) => minutesAfter(e) > SAME_HOUR_MINUTES);
  const pairs = follows
    .map((second) => ({ first: prior.get(second.slug)!, second, minutes: minutesAfter(second) }))
    .sort((a, b) => a.minutes - b.minutes);
  const byExchange: Row[] = [
    ...exchanges.map((name) => ({ name, note: name === "Upbit" ? "primary study" : "added Dec 13, same rules", inf: pairedInference(events.filter((e) => exchangeOf(e) === name)) })),
    { name: "Both", inf: pairedInference(events), total: true },
  ];
  const adjusted = marketAdjusted(events, benchmark);
  const adjustedInf = pairedInference(adjusted);
  if (adjustedInf.pairs > 0) {
    const missing = events.filter((e) => !benchmark[e.slug]).length;
    byExchange.push({
      name: "Both, net of SOL",
      note: `each return minus SOL's over the same candles${missing ? `; ${missing} without SOL candles left out` : ""}`,
      inf: adjustedInf,
      total: true,
    });
  }
  const byOrder: Row[] = [
    { name: "First notice", note: "token not yet listed on the other exchange", inf: pairedInference(firsts) },
    { name: "Second notice, within the hour", note: `≤ ${SAME_HOUR_MINUTES} min after the other exchange`, inf: pairedInference(sameHour) },
    { name: "Second notice, days later", inf: pairedInference(later) },
  ];
  const firstInf = byOrder[0].inf, sameInf = byOrder[1].inf;
  return (
    <section className="landing-section replication" id="replication">
      <p className="section-label">Does it hold up?</p>
      <h2>Same test on {exchanges.join(" and ")}</h2>
      <p>
        Bithumb notices were screened with the same rules and none of them were used to build the Upbit result. Each bead is one paired event:
        filled when the hour after detection moved more, by size, than the hour before. The whiskers are 95% bootstrap ranges for the median
        1h return before (grey) and after (blue), on a log scale.
      </p>
      <Board label="Exchange" rows={byExchange} />
      <h3 className="rep-h3">The second notice was already priced in</h3>
      <p>
        {pairs.length} tokens in the sample were listed by both exchanges. On the first notice, <strong>{firstInf.after} of {firstInf.pairs}</strong> moved
        more after detection. When the second exchange followed within the hour, its “before” hour already held the first notice’s jump:
        median {formatSignedPercent(sameInf.pre.median)} before, and {sameInf.before} of {sameInf.pairs} moved more before. Second notices days later moved little either way.
      </p>
      <p className="ep-legend">
        <span className="ep-first-t">■ first notice, hour after</span> <span className="ep-pre-t">■ second notice, hour before</span>{" "}
        <span className="ep-post-key">■ second notice, hour after</span> · bar height is the size of the move on a log scale · red border: within the hour
      </p>
      <EchoPairs pairs={pairs} />
      <Board label="Notice order" rows={byOrder} />
      <p className="section-more">
        Two-sided exact sign test, ties dropped. Bootstrap: 4,000 resamples, fixed seed; no range is shown for groups under {MIN_RANGE_N}. The first-or-second split was drawn after we saw the Bithumb data,
        and the groups are small, so read it as a pattern to test on more notices, not a proven effect.{" "}
        <Link href="/methodology#inference">How we test <span aria-hidden="true">→</span></Link>
      </p>
    </section>
  );
}
