import Link from "next/link";
import type { ListingEvent } from "@/lib/events";
import { pairedInference, placeboTest, priorListings, type PairedInference, type PlaceboResult } from "@/lib/stats.mjs";
import { computeControls } from "@/lib/controls.mjs";
import { medianPath } from "@/lib/path.mjs";
import { EventPath } from "./EventPath";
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

type PlaceboRow = { name: string; note?: string; after: PlaceboResult; before: PlaceboResult; afterPct: number[]; beforePct: number[] };

/**
 * Where each event's hour before (above the line) and hour after (below) rank among that pool's own earlier hours.
 * Ten columns are the deciles of that rank; each dot is one event, stacked inside its decile. The shaded column is the top 10%.
 */
function RankArt({ row }: { row: PlaceboRow }) {
  const w = 360, bins = 10, binW = (w - 16) / bins, perRow = 5, gap = 6.4, r = 2.4;
  const binOf = (pct: number) => Math.min(bins - 1, Math.floor(pct / (100 / bins)));
  const layout = (values: number[]) => {
    const counts = new Array(bins).fill(0);
    return values.map((v) => { const b = binOf(v); const i = counts[b]++; return { b, col: i % perRow, row: Math.floor(i / perRow) }; });
  };
  const pre = layout(row.beforePct), post = layout(row.afterPct);
  const rows = Math.max(1, ...pre.map((d) => d.row + 1), ...post.map((d) => d.row + 1));
  const mid = 4 + rows * gap + 3;
  const h = mid * 2;
  const cx = (b: number, col: number) => 8 + b * binW + (binW - perRow * gap) / 2 + gap / 2 + col * gap;
  return (
    <svg className="art rank-art" viewBox={`0 0 ${w} ${h}`} style={{ maxHeight: `${h}px` }} aria-hidden="true">
      <rect x={8 + (bins - 1) * binW} y="0" width={binW} height={h} className="rank-zone" />
      <line x1="8" x2={w - 8} y1={mid} y2={mid} className="rank-axis" />
      {pre.map((d, i) => <circle key={`b${i}`} cx={cx(d.b, d.col)} cy={mid - 5 - d.row * gap} r={r} className={d.b === bins - 1 ? "rank-pre hit" : "rank-pre"} />)}
      {post.map((d, i) => <circle key={`a${i}`} cx={cx(d.b, d.col)} cy={mid + 5 + d.row * gap} r={r} className={d.b === bins - 1 ? "rank-post hit" : "rank-post"} />)}
    </svg>
  );
}

const hitsText = (r: PlaceboResult) => `${r.hits} of ${r.n}`;

function PlaceboBoard({ rows }: { rows: PlaceboRow[] }) {
  return (
    <div className="rep-table rank-table" role="table" aria-label="Against the pool's own hours">
      <div className="rep-row rank-row rep-head" role="row">
        <span role="columnheader">Group</span>
        <span role="columnheader">Hour before unusual</span>
        <span role="columnheader">Hour after unusual</span>
        <span role="columnheader">Chance alone</span>
        <span role="columnheader" className="rep-art-col"><span className="sr-only">Ranks of each event</span></span>
      </div>
      {rows.map((row) => (
        <div className="rep-row rank-row" role="row" key={row.name}>
          <span role="cell" className="rep-name">{row.name}{row.note && <small>{row.note}</small>}</span>
          <span role="cell" data-label="Hour before unusual"><strong>{hitsText(row.before)}</strong><small>p {pText(row.before.p)}</small></span>
          <span role="cell" data-label="Hour after unusual" className="rep-after"><strong>{hitsText(row.after)}</strong><small>p {pText(row.after.p)}</small></span>
          <span role="cell" data-label="Chance alone">about {row.after.expected.toFixed(1)}<small>of {row.after.n} expected</small></span>
          <span role="cell" className="rep-art-col"><RankArt row={row} /></span>
        </div>
      ))}
    </div>
  );
}

function placeboRow(name: string, list: ListingEvent[], note?: string): PlaceboRow {
  const c = computeControls(list);
  const withBefore = c.rows.filter((r) => r.before);
  return {
    name, note,
    after: placeboTest(c.rows.map((r) => ({ count: r.count, below: r.absolute.below }))),
    before: placeboTest(withBefore.map((r) => ({ count: r.count, below: r.before!.below }))),
    afterPct: c.rows.map((r) => r.absolute.percentile),
    beforePct: withBefore.map((r) => r.before!.percentile),
  };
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
  const placebo: PlaceboRow[] = [
    ...exchanges.map((name) => placeboRow(name, events.filter((e) => exchangeOf(e) === name))),
    placeboRow("First notice", firsts),
    placeboRow("Second notice, within the hour", sameHour),
    placeboRow("Second notice, days later", later),
  ];
  const firstPath = medianPath(firsts);
  const samePath = medianPath(sameHour, { band: sameHour.length >= MIN_RANGE_N });
  const pathAt = (pts: typeof firstPath, m: number) => pts.find((p) => p.m === m)?.median ?? null;
  const up = placebo[0], firstP = placebo[exchanges.length], sameP = placebo[exchanges.length + 1];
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
      <h3 className="rep-h3">A second notice within the hour was mostly priced in</h3>
      <p>
        Line up every first notice at its own detection time and the median price is flat for two hours, then
        {" "}<strong>{formatSignedPercent(pathAt(firstPath, 5))}</strong> by the first five-minute close after detection. When the second exchange followed
        within the hour, its price had already climbed a median {formatSignedPercent(sameInf.pre.median)} in the hour before its own notice.
        The second notice still added {formatSignedPercent(pathAt(samePath, 60))} in the hour after, so it was partly, not fully, priced in.
      </p>
      <EventPath series={[
        { label: "First notice", n: firsts.length, points: firstPath, cls: "path-first", band: true },
        { label: "Second notice within the hour", n: sameHour.length, points: samePath, cls: "path-second", band: sameHour.length >= MIN_RANGE_N },
      ]} />
      <p>
        {pairs.length} tokens in the sample were listed by both exchanges. On the first notice, <strong>{firstInf.after} of {firstInf.pairs}</strong> moved
        more after detection. Within the hour, {sameInf.before} of {sameInf.pairs} second notices moved more before than after; days later, second notices moved little either way.
      </p>
      <p className="ep-legend">
        <span className="ep-first-t">■ first notice, hour after</span> <span className="ep-pre-t">■ second notice, hour before</span>{" "}
        <span className="ep-post-key">■ second notice, hour after</span> · bar height is the size of the move on a log scale · red border: within the hour
      </p>
      <EchoPairs pairs={pairs} />
      <Board label="Notice order" rows={byOrder} />
      <h3 className="rep-h3">Measured against each pool&apos;s ordinary hours</h3>
      <p>
        A second check that needs no before-and-after pairing: rank each hour against the same pool&apos;s own earlier hourly moves, by size.
        If the notice changed nothing, an hour would land in the top 10% about one time in ten. On Upbit the hour after detection did it
        in <strong>{hitsText(up.after)}</strong> events, while the hour before did it in {hitsText(up.before)}, close to chance. Across first notices it was {hitsText(firstP.after)} after
        and {hitsText(firstP.before)} before. For second notices within the hour, the hour <em>before</em> was already unusual in {hitsText(sameP.before)}.
      </p>
      <p className="ep-legend">
        <span>● above the line: hour before</span> <span className="ep-first-t">● below: hour after</span> · each dot is one event, in the tenth of the pool&apos;s own hours its move ranks in, smallest on the left · shaded: top 10%
      </p>
      <PlaceboBoard rows={placebo} />
      <p className="section-more">
        Two-sided exact sign test, ties dropped. Bootstrap: 4,000 resamples, fixed seed; no range is shown for groups under {MIN_RANGE_N}. The first-or-second split was drawn after we saw the Bithumb data,
        and the groups are small, so read it as a pattern to test on more notices, not a proven effect. The ordinary-hours test is one-sided
        and exact under the assumption that, without a notice, the hour would rank like any of the pool&apos;s earlier hours; the hour before
        detection landing near chance is our check on that.{" "}
        <Link href="/methodology#inference">How we test <span aria-hidden="true">→</span></Link>
      </p>
    </section>
  );
}
