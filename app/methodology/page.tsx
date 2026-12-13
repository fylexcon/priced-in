import type { Metadata } from "next";
import Link from "next/link";
import archiveSnapshot from "@/data/snapshot.json";
import notices from "@/data/notices.upbit.json";
import bithumbNotices from "@/data/notices.bithumb.json";
import { getAllEvents, getBenchmark, getExclusions, getNoticeCounts, getPrimaryEvents, getStats, type ListingEvent } from "@/lib/events";
import { pairedInference, placeboTest, priorListings } from "@/lib/stats.mjs";
import { marketAdjusted } from "@/lib/benchmark.mjs";
import { formatSignedPercent, formatUsd } from "@/lib/format";
import { buildHeadline } from "@/lib/headline.mjs";
import { computeExactHourSensitivity } from "@/lib/sensitivity.mjs";
import { computeControls, MIN_CONTROLS } from "@/lib/controls.mjs";
import { leadIn } from "@/lib/path.mjs";
import { COINGECKO_ENDPOINTS, REPO_URL } from "@/lib/site";
import { CoinGeckoBadge } from "../components/Footer";
import { BuildLine, NewSinceLine, PendingList, getDatasetStatus, scheduleTime } from "../components/DatasetStatus";
import { MARKET_GRACE_SECONDS, SETTLE_SECONDS } from "@/lib/live.mjs";

export const metadata: Metadata = {
  title: "Methodology — Priced In",
  description: "How Priced In selects Solana pools, measures returns at one-hour cutoffs and counts buys in the preceding hour and detection minute.",
};

// Dated entries from the project's commit history. Facts only.
const CHANGELOG: { date: string; items: string[] }[] = [
  {
    date: "2026-12-13",
    items: [
      "Bithumb spot listing notices screened with the same rules as Upbit and shown as a replication; the headline stays on the Upbit study.",
      "Exact sign test and bootstrap ranges for the paired medians; second notices on a token already listed by the other exchange shown separately.",
      "Returns net of SOL's own move, from five-minute SOL/USDC pool candles over each event's cutoffs.",
      "Exact test of the hours before and after detection against each pool's own earlier hourly moves.",
      "Median price path from two hours before to two hours after detection, with a bootstrap band that resamples whole events.",
      "Check on detection lag: how much each Upbit price moved in the 15 minutes before archive detection.",
      "Incremental rebuild (npm run update): adds new archive notices, keeps every published event and exclusion unchanged, and lists notices under 12 hours old as pending.",
      "GitHub Actions rebuild workflow added; the status line reports whether the current snapshot came from a scheduled rebuild or a manual build.",
    ],
  },
  {
    date: "2026-12-10",
    items: [
      "Added FAQ, methodology page, feedback form and a fuller footer; 24h return windows now show dates.",
      "Redesigned the landing page and event explorer; dashboard moved to /app (event URLs unchanged).",
      "Labelled T as archive detection time, paired the before/after medians, and added data validation guards.",
      "Share cards (Open Graph PNG) for every event.",
      "Key transactions re-checked on Solana mainnet at build time.",
      "Pool legs netted per transaction so round trips no longer count as buys; trades in the detection block second reported separately.",
      "First dataset: 109 archived Upbit notices screened, 15 eligible Solana events.",
    ],
  },
];

const rankText = (value: number) => `${Number(value.toFixed(1))}%`;

function ControlComparison({ events }: { events: ListingEvent[] }) {
  const { rows, excluded, absolute, signed, windows, medianAbsoluteControl, medianAbsoluteAfter } = computeControls(events);
  const unpaired = events.filter(e => e.returns.pre_1h == null && rows.some(row => row.slug === e.slug));
  const largestCount = Math.max(...rows.map(row => row.count));
  return (
    <section id="controls" className="doc-section">
      <h2>Is this just normal volatility?</h2>
      {rows.length > 0 && (
        <>
          <p>
            The median move was <strong>{medianAbsoluteControl?.toFixed(2)}%</strong> across {windows} earlier hours
            and <strong>{medianAbsoluteAfter?.toFixed(2)}%</strong> across {rows.length} listings in the hour after detection.
            We count rises and falls by size and compare each listing only with its own pool.
          </p>
          <p>
            By size, <strong>{absolute.above90} of {rows.length}</strong> moves exceeded their pool’s 90th percentile
            and <strong>{absolute.above95} of {rows.length}</strong> exceeded its 95th. For signed returns, the counts
            were {signed.above90} of {rows.length} and {signed.above95} of {rows.length}, respectively.
          </p>
          <table className="control-ranks">
            <caption>
              Ranks show the share of earlier hours with a lower signed return or a smaller absolute move.
              Each mark represents one control hour. Blue marks show smaller moves.
            </caption>
            <thead>
              <tr><th scope="col">Pool</th><th scope="col">Hours</th><th scope="col">1h after</th><th scope="col">Signed</th><th scope="col">Size</th></tr>
            </thead>
            <tbody>
              {rows.map(row => (
                <tr key={row.slug}>
                  <th scope="row"><Link href={`/e/${row.slug}`}>{row.symbol}</Link></th>
                  <td>{row.count}</td>
                  <td>{formatSignedPercent(row.after)}</td>
                  <td>{rankText(row.signed.percentile)}</td>
                  <td>
                    <div className="control-size">
                      <span aria-hidden="true" style={{ width: `${100 * row.count / largestCount}%` }}>
                        {Array.from({ length: row.count }, (_, i) => <i key={i} className={i < row.absolute.below ? "smaller" : ""} />)}
                      </span>
                      {rankText(row.absolute.percentile)}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
      <p>
        We step back from T − 2h in non-overlapping one-hour intervals, using the stored five-minute candles.
        Both closes must meet the same 30-minute age limit as the headline. We skip gaps and require at least {MIN_CONTROLS} valid
        hours and a return after detection. A return before detection isn’t required.
        {unpaired.length > 0 && ` That adds ${unpaired.map(e => e.symbol).join(", ")} to the comparison.`}
      </p>
      {excluded.length > 0 && (
        <p>We excluded {excluded.map(e => `${e.symbol} (${e.count} hours, ${e.reason})`).join(", ")}.</p>
      )}
      <p>
        We use nearest-rank percentiles and count only strict exceedances. With fewer than 20 hours, the 95th percentile
        is the largest observation. These short histories can include other news. This small sample cannot establish
        that the notices caused the moves.
      </p>
    </section>
  );
}

const LEAD_QUIET_PCT = 1.5;

export default function MethodologyPage() {
  // The headline analysis is the Upbit study; Bithumb is reported separately in #inference.
  const events = getPrimaryEvents();
  const allEvents = getAllEvents();
  const priorAll = priorListings(allEvents);
  const lead = leadIn(events);
  const leadQuiet = lead.filter((r) => Math.abs(r.into) < LEAD_QUIET_PCT);
  const leadLoud = lead.filter((r) => Math.abs(r.into) >= LEAD_QUIET_PCT);
  const leadNextMedian = (() => {
    const v = lead.map((r) => r.next).sort((a, b) => a - b);
    return v.length ? (v.length % 2 ? v[(v.length - 1) / 2] : (v[v.length / 2 - 1] + v[v.length / 2]) / 2) : null;
  })();
  const noticeCounts = getNoticeCounts();
  const noticeTotal = Object.values(noticeCounts).reduce((a, b) => a + b, 0);
  const upbitInf = pairedInference(events);
  const bithumbInf = pairedInference(allEvents.filter((e) => e.exchange === "Bithumb"));
  const ranked = (list: typeof allEvents) => {
    const c = computeControls(list);
    return {
      after: placeboTest(c.rows.map((r) => ({ count: r.count, below: r.absolute.below }))),
      before: placeboTest(c.rows.filter((r) => r.before).map((r) => ({ count: r.count, below: r.before!.below }))),
    };
  };
  const upbitRank = ranked(events);
  const bithumbRank = ranked(allEvents.filter((e) => e.exchange === "Bithumb"));
  const pText = (p: number | null) => (p == null ? "p n/a" : p < 0.0001 ? "p < 0.0001" : p < 0.001 ? "p < 0.001" : `p = ${p.toFixed(3)}`);
  const prior = priorListings(allEvents);
  const benchmark = getBenchmark();
  const netInf = pairedInference(marketAdjusted(allEvents, benchmark));
  const netUpbitInf = pairedInference(marketAdjusted(events, benchmark));
  const stats = getStats(events);
  const headline = buildHeadline(events);
  const sensitivity = computeExactHourSensitivity(events);
  const { strict: strict60, baselineCentered: base60 } = sensitivity;
  const headlineBeforeSymbols = events
    .filter((e) => e.returns.pre_1h !== null && e.returns.post_1h !== null && Math.abs(e.returns.pre_1h) > Math.abs(e.returns.post_1h))
    .map((e) => e.symbol);
  const exclusions = getExclusions();
  const reasons = Object.entries(
    exclusions.excluded.reduce<Record<string, number>>((acc, x) => {
      acc[x.reason] = (acc[x.reason] ?? 0) + 1;
      return acc;
    }, {}),
  ).sort((a, b) => b[1] - a[1]);
  const rpcChecks = events.flatMap((e) => e.rpc_checks ?? []);
  const rpcOk = rpcChecks.filter((c) => c.ok && c.block_time_matches).length;
  const noticeTimes = ([...notices, ...bithumbNotices] as { t?: string }[]).map((n) => n.t).filter((t): t is string => Boolean(t)).sort();
  const dataset = getDatasetStatus();
  const incompleteWindows = events.filter((e) => e.trades_windows && (!e.trades_windows.pre.complete || !e.trades_windows.post.complete)).length;

  return (
    <main className="main doc-page" id="main">
      <p className="section-label">Methodology</p>
      <h1>How Priced In measures a listing</h1>
      <p className="doc-lead">
        We compare Solana DEX returns at one-hour cutoffs around the time the archive detected each Upbit listing notice.
        We measure buys separately in the preceding hour and the detection minute. Each event is computed once and then kept as published; new notices are added as they reach the archive.
      </p>

      <dl className="status-list glossary" aria-label="Key terms">
        <div><dt>Archive detection</dt><dd>The moment the CryptoListing.ws archive recorded an Upbit listing notice, to the microsecond. Upbit publishes no signed timestamp we can read, so this is the reference point.</dd></div>
        <div><dt>T</dt><dd>We use the start of the whole second containing archive detection for return cutoffs and trade windows. We keep the full timestamp in the source record.</dd></div>
        <div><dt>Cutoff</dt><dd>A fixed offset from T where a return is read: 24h and 1h before, 1h and 6h after. We use the latest five-minute candle that closed by each cutoff, so the actual span can differ slightly (see <a href="#returns">Returns</a>).</dd></div>
      </dl>

      <div className="doc-body">
      <nav className="doc-toc" aria-label="On this page">
        <a href="#reference-time">Reference time</a>
        <a href="#selection">Event and pool selection</a>
        <a href="#returns">Returns</a>
        <a href="#sensitivity">60-minute sensitivity check</a>
        <a href="#controls">Normal volatility</a>
        <a href="#inference">Uncertainty and replication</a>
        <a href="#buys">Onchain buys</a>
        <a href="#limits">Limits</a>
        <a href="#data-sources">Data sources</a>
        <a href="#status">Status &amp; changelog</a>
      </nav>
      <div className="doc-article">
      <section id="reference-time" className="doc-section">
        <h2>Reference time (T)</h2>
        <p>
          T is the moment the <a href="https://cryptolisting.ws" target="_blank" rel="noopener noreferrer">CryptoListing.ws</a>{" "}
          archive detected the Upbit notice. It is not an exchange-signed publish time, which isn&apos;t available.
          Upbit may have published slightly earlier, so &ldquo;before T&rdquo; can include a short period after
          publication.
        </p>
        <p>
          A late detection would show in the data: the listing jump would already be in the closes before T. In{" "}
          <strong>{leadQuiet.length} of {lead.length}</strong> Upbit events with candles, the price moved less than{" "}
          {LEAD_QUIET_PCT}% in the 15 minutes before T, while the median first five-minute close after T was{" "}
          <strong>{formatSignedPercent(leadNextMedian)}</strong>.
          {leadLoud.length > 0 && (
            <>
              {" "}The {leadLoud.length === 1 ? "exception" : "exceptions"}:{" "}
              {leadLoud.map((r, i) => {
                const p = priorAll.get(r.slug);
                const gap = p ? Math.round((Date.parse(allEvents.find((e) => e.slug === r.slug)!.t) - Date.parse(p.t)) / 60000) : null;
                return (
                  <span key={r.slug}>
                    {i ? ", " : ""}<Link href={`/e/${r.slug}`}>{r.symbol}</Link> ({formatSignedPercent(r.into)}
                    {p && gap != null ? `, listed by ${p.exchange || "Upbit"} ${gap} minutes earlier` : ""})
                  </span>
                );
              })}.
            </>
          )}{" "}
          So in the typical event any delay between publication and detection fits inside the five-minute candle
          that contains T. A delay of a few minutes can&apos;t be ruled out, and that candle mixes trades from both sides.
        </p>
      </section>

      <section id="selection" className="doc-section">
        <h2>Event and pool selection</h2>
        <ul>
          <li>Only {exclusions.rules.exchange} &ldquo;{exclusions.rules.notice_type}&rdquo; notices; the first notice per ticker.</li>
          <li>The ticker must map to a CoinGecko coin with a Solana mint and an Upbit market. Incremental builds first check for these at least {SETTLE_SECONDS / 3600} hours after detection. If either is missing, the notice stays pending until a match appears or a successful check at least {MARKET_GRACE_SECONDS / 3600} hours after detection still finds no match.</li>
          <li>Stablecoins are excluded. Tokens native to another chain are kept and labelled &ldquo;bridged&rdquo;.</li>
          <li>Pool: of the top three Solana pools CoinGecko returns, the one with the most USD volume in completed hourly candles in the 24 hours before T. It needs at least {formatUsd(exclusions.rules.min_pre24h_pool_volume_usd)}.</li>
        </ul>
        <div className="table-wrap doc-table">
          <table>
            <caption className="sr-only">Why archived notices were excluded</caption>
            <thead><tr><th>Exclusion reason</th><th className="num">Notices</th></tr></thead>
            <tbody>
              {reasons.map(([reason, n]) => (
                <tr key={reason}><td>{reason}</td><td className="num">{n}</td></tr>
              ))}
              <tr><td><strong>Eligible events</strong></td><td className="num"><strong>{allEvents.length}</strong></td></tr>
              <tr><td><strong>Archived notices screened</strong></td><td className="num"><strong>{dataset.screened}</strong></td></tr>
            </tbody>
          </table>
        </div>
        <p>See each <a href="/app#excluded-notices">excluded notice and its source</a>.</p>
      </section>

      <section id="returns" className="doc-section">
        <h2>Returns</h2>
        <ul>
          <li>We take the latest completed five-minute USD candle in the selected pool at each cutoff (24h and 1h before T, 1h and 6h after T). The baseline is the latest candle that closed by T.</li>
          <li>For returns before detection, we measure the change from the earlier close to the baseline. For returns after detection, we measure the change from the baseline to the later close.</li>
          <li>Closes can be up to 30 minutes old at T and the other cutoffs, except at 24h where we allow three hours. Older or missing prices yield <code>n/a</code>.</li>
          <li>Each event shows the baseline age and actual close times. For <Link href="/e/sanc-upbit-2026-11-13">Sanctum</Link>, the baseline closed 10m 01s before T, so the one-hour cutoffs give spans of 55 minutes before and 70 minutes after (see the <a href="#sensitivity">exact 60-minute sensitivity check</a> below).</li>
          <li>The headline medians use the same {stats.comparableCount} events with returns at both one-hour cutoffs.</li>
          <li>We round each return to two decimal places before taking the median, then display the median to two decimal places.</li>
        </ul>
      </section>

      <section id="sensitivity" className="doc-section">
        <h2>Exact 60-minute sensitivity check</h2>
        <p>
          Because the default one-hour cutoffs allow completed five-minute candles up to 30 minutes old, a quiet pool
          can yield asymmetric before/after spans (such as Sanctum&apos;s 55 minutes before vs 70 minutes after).
          To test whether asymmetric spans drive the finding, we recompute directly from the committed five-minute
          candles using the same <code>candleAt</code> and <code>pct</code> pipeline functions in{" "}
          <code>lib/returns.mjs</code> under two exact 60-minute rules.
        </p>
        <div className="table-wrap doc-table">
          <table>
            <caption className="sr-only">Comparison of default one-hour cutoffs and exact 60-minute sensitivity checks</caption>
            <thead>
              <tr>
                <th>Window rule</th>
                <th className="num">Paired</th>
                <th className="num">More after</th>
                <th className="num">More before</th>
                <th className="num">Med. before</th>
                <th className="num">Med. after</th>
                <th className="num">Flipped</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Default 1h cutoffs (up to 30m stale)</td>
                <td className="num" data-label="Paired">{headline.pairs}</td>
                <td className="num" data-label="More after">{headline.after} of {headline.pairs}</td>
                <td className="num" data-label="More before">{headline.before}{headlineBeforeSymbols.length ? ` (${headlineBeforeSymbols.join(", ")})` : ""}</td>
                <td className="num" data-label="Median before">{headline.preText}</td>
                <td className="num" data-label="Median after">{headline.postText}</td>
                <td className="num" data-label="Flipped">—</td>
              </tr>
              <tr>
                <td>Exact 60m around the last 5-min boundary ≤ T</td>
                <td className="num" data-label="Paired">{strict60.pairs}</td>
                <td className="num" data-label="More after">{strict60.after} of {strict60.pairs}</td>
                <td className="num" data-label="More before">{strict60.before}{strict60.beforeSymbols.length ? ` (${strict60.beforeSymbols.join(", ")})` : ""}</td>
                <td className="num" data-label="Median before">{strict60.preText}</td>
                <td className="num" data-label="Median after">{strict60.postText}</td>
                <td className="num" data-label="Flipped">{strict60.flipped.length === 0 ? "0 (none)" : `${strict60.flipped.length} (${strict60.flipped.map((f) => f.symbol).join(", ")})`}</td>
              </tr>
              <tr>
                <td>Exact ±60m from baseline close</td>
                <td className="num" data-label="Paired">{base60.pairs}</td>
                <td className="num" data-label="More after">{base60.after} of {base60.pairs}</td>
                <td className="num" data-label="More before">{base60.before}{base60.beforeSymbols.length ? ` (${base60.beforeSymbols.join(", ")})` : ""}</td>
                <td className="num" data-label="Median before">{base60.preText}</td>
                <td className="num" data-label="Median after">{base60.postText}</td>
                <td className="num" data-label="Flipped">{base60.flipped.length === 0 ? "0 (none)" : `${base60.flipped.length} (${base60.flipped.map((f) => f.symbol).join(", ")})`}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <ul>
          <li>
            <strong>Events that flip:</strong>{" "}
            {strict60.flipped.length === 0 && base60.flipped.length === 0
              ? "0 events flip side between moving more before vs after archive detection under either exact 60-minute rule."
              : [
                  strict60.flipped.length > 0
                    ? `Strict exact 60m around T: ${strict60.flipped.map((f) => `${f.symbol} (${f.headlineSide} → ${f.exactSide})`).join(", ")}.`
                    : "Strict exact 60m around T: 0 flipped.",
                  base60.flipped.length > 0
                    ? `Baseline-centered exact ±60m: ${base60.flipped.map((f) => `${f.symbol} (${f.headlineSide} → ${f.exactSide})`).join(", ")}.`
                    : "Baseline-centered exact ±60m: 0 flipped.",
                ].join(" ")}
          </li>
          {strict60.droppedFromHeadline.length > 0 && (
            <li>
              <strong>Strict exact 60m around T ({strict60.after} of {strict60.pairs}):</strong> requires the immediate
              completed five-minute candle at the five-minute boundary at or before T, T−1h and T+1h (zero stale
              fallback candles). Compared with the {headline.pairs} paired events,{" "}
              {strict60.droppedFromHeadline.map((d, i) => (
                <span key={d.slug}>
                  {i > 0 ? ", " : ""}
                  <Link href={`/e/${d.slug}`}>{d.symbol}</Link> (default{" "}
                  {d.headlinePreSpanMinutes ?? "n/a"}m before / {d.headlinePostSpanMinutes ?? "n/a"}m after)
                </span>
              ))}{" "}
              drop out because a cutoff had no exact candle.
            </li>
          )}
          <li>
            <strong>Exact ±60m centered on each baseline close ({base60.after} of {base60.pairs}):</strong> keeps each
            event&apos;s baseline close and requires exact completed candles 60 minutes before and 60 minutes after it.
            {base60.recomputed.length > 0 && (
              <>
                {" "}Recomputed events:{" "}
                {base60.recomputed.map((r, i) => (
                  <span key={r.slug}>
                    {i > 0 ? "; " : ""}
                    <Link href={`/e/${r.slug}`}>{r.symbol}</Link> moves from{" "}
                    {formatSignedPercent(r.headlinePre)} / {formatSignedPercent(r.headlinePost)} to{" "}
                    {formatSignedPercent(r.exactPre)} before / {formatSignedPercent(r.exactPost)} after (more{" "}
                    {r.exactSide})
                  </span>
                ))}
                .
              </>
            )}
            {base60.droppedFromHeadline.length > 0 && (
              <>
                {" "}Excluded due to a missing exact 60-minute candle:{" "}
                {base60.droppedFromHeadline.map((d, i) => (
                  <span key={d.slug}>
                    {i > 0 ? ", " : ""}
                    <Link href={`/e/${d.slug}`}>{d.symbol}</Link>
                  </span>
                ))}
                .
              </>
            )}
          </li>
        </ul>
      </section>

      <ControlComparison events={events} />
      <section id="inference" className="doc-section">
        <h2>Uncertainty and replication</h2>
        <p>
          With so few events we report how sure each number is. The sign test asks how often a fair coin would give at least as many
          &ldquo;moved more after&rdquo; results; ties are dropped and the p-value is two-sided and exact. Each median carries a 95% percentile
          bootstrap range from 4,000 resamples with a fixed seed, so the same data always prints the same range.
        </p>
        <dl className="status-list">
          <div><dt>Upbit (primary)</dt><dd>{upbitInf.after} of {upbitInf.pairs} moved more after, p = {upbitInf.sign.twoSided?.toFixed(3)}. Median 1h before {formatSignedPercent(upbitInf.pre.median)} ({formatSignedPercent(upbitInf.pre.low)} to {formatSignedPercent(upbitInf.pre.high)}), after {formatSignedPercent(upbitInf.post.median)} ({formatSignedPercent(upbitInf.post.low)} to {formatSignedPercent(upbitInf.post.high)}).</dd></div>
          <div><dt>Bithumb (replication)</dt><dd>{bithumbInf.after} of {bithumbInf.pairs} moved more after, p = {bithumbInf.sign.twoSided?.toFixed(3)}. Median 1h before {formatSignedPercent(bithumbInf.pre.median)} ({formatSignedPercent(bithumbInf.pre.low)} to {formatSignedPercent(bithumbInf.pre.high)}), after {formatSignedPercent(bithumbInf.post.median)} ({formatSignedPercent(bithumbInf.post.low)} to {formatSignedPercent(bithumbInf.post.high)}).</dd></div>
          {netInf.pairs > 0 && (
            <div><dt>Net of SOL</dt><dd>Subtracting SOL&apos;s own USD return over the same five-minute candles: Upbit {netUpbitInf.after} of {netUpbitInf.pairs} moved more after (p = {netUpbitInf.sign.twoSided?.toFixed(3)}), both exchanges {netInf.after} of {netInf.pairs} (p = {netInf.sign.twoSided?.toFixed(3)}). Median net 1h after {formatSignedPercent(netInf.post.median)} ({formatSignedPercent(netInf.post.low)} to {formatSignedPercent(netInf.post.high)}). SOL prices are five-minute closes of a deep SOL/USDC pool from the same CoinGecko onchain OHLCV endpoint.</dd></div>
          )}
          <div><dt>Against own hours</dt><dd>The hour after detection ranked in the top 10% of that pool&apos;s own earlier hourly moves, by size, in {upbitRank.after.hits} of {upbitRank.after.n} Upbit events (about {upbitRank.after.expected.toFixed(1)} expected by chance, {pText(upbitRank.after.p)}) and {bithumbRank.after.hits} of {bithumbRank.after.n} Bithumb events (about {bithumbRank.after.expected.toFixed(1)} expected, {pText(bithumbRank.after.p)}). The hour before did it in {upbitRank.before.hits} of {upbitRank.before.n} Upbit events ({pText(upbitRank.before.p)}) and {bithumbRank.before.hits} of {bithumbRank.before.n} Bithumb events ({pText(bithumbRank.before.p)}).</dd></div>
        </dl>
        <p>
          The ordinary-hours test needs no pairing and no market benchmark. If a notice changed nothing, the size of the hour after T would
          rank like any of the pool&apos;s earlier hours, so with n earlier hours the chance of beating at least 90% of them is
          (n + 1 &minus; k) / (n + 1), where k = &lceil;0.9n&rceil;; ties count against beating. Events have different n, so the number of hits
          follows a Poisson-binomial law and we report its exact upper tail. Hours next to each other are not independent and volatility
          clusters, which this test does not model; the hour before detection landing near its chance rate is our check that the pool was not
          simply getting busier around T. Bithumb&apos;s count includes second notices that came within the hour of Upbit&apos;s, whose hour after
          still carries the first notice&apos;s move.
        </p>
        <p>
          Bithumb notices were added on 13 December 2026, after the Upbit result was published, and screened with exactly the same rules,
          pools and windows. We report them whatever they show. The headline, hero and share cards stay on the Upbit study so that a number
          we published does not change because a second exchange was added.
        </p>
        <p>
          {prior.size} events are a second notice: the same Solana mint had already been listed by the other exchange. When the second
          notice came within an hour of the first, the first notice&apos;s move falls inside the second one&apos;s &ldquo;before&rdquo; hour. We
          drew this split after looking at the Bithumb data, so treat it as a pattern to test on new notices, not a pre-registered result.
          The <Link href="/#replication">replication section</Link> shows every pair, and a median price path for each group: every
          event&apos;s five-minute closes as a % change from its own price at T, with a 95% band from 1,000 bootstrap resamples of whole
          events (drawn only for groups of five or more).
        </p>
      </section>

      <section id="buys" className="doc-section">
        <h2>Onchain buys</h2>
        <ul>
          <li>Trades come from CoinGecko&apos;s historical trades for the token&apos;s mint across all its Solana pools.</li>
          <li>We count buys in the preceding hour <code>[T-1h, T)</code> and the detection minute <code>[T, T+60s)</code>, using the start of the detection second for T.</li>
          <li>Pool legs of one transaction are netted by token amount. A transaction is a buy only if the sender ends up with more of the token, so routing and round trips don&apos;t count.</li>
          <li>Solana block times have one-second resolution. Buys in the block second containing T can&apos;t be ordered against detection, so they are shown separately. The first observed buy after T is reported as a group for its second.</li>
          <li>A trade window that hit an API error or page limit is not published. {incompleteWindows === 0 ? "In the current data all windows are complete." : `${incompleteWindows} event${incompleteWindows === 1 ? " has" : "s have"} an incomplete window.`}</li>
          <li>&ldquo;Sender&rdquo; is the transaction sender CoinGecko reports, not a verified owner.</li>
          <li>Key transactions were re-read from Solana mainnet (<code>getTransaction</code>, finalized): {rpcOk} of {rpcChecks.length} succeeded and sit on the stated side of T.</li>
        </ul>
        <p className="caveat">Buying before an announcement is not proof of prior knowledge.</p>
      </section>

      <section id="limits" className="doc-section">
        <h2>Limits</h2>
        <ul>
          <li>Small sample: {stats.count} eligible Upbit events, {stats.comparableCount} with returns at both one-hour cutoffs, plus {allEvents.length - events.length} Bithumb events. The medians describe only this sample.</li>
          <li>Survivorship: matching uses today&apos;s CoinGecko coin and exchange ticker data, and only today&apos;s top three pools. Delisted markets and older pools can be missed.</li>
          <li>Only Solana DEX activity is measured, not centralized exchanges or other chains.</li>
          <li>Five-minute candles hide moves inside a candle. The candle containing T mixes trades from both sides.</li>
          <li>This is a description of past timing. It is not a trading signal and not financial advice.</li>
        </ul>
      </section>

      <section id="data-sources" className="doc-section">
        <div className="landing-section-head"><h2>Data sources</h2><CoinGeckoBadge /></div>
        <dl className="endpoint-list">
          {COINGECKO_ENDPOINTS.map((e) => (
            <div key={e.path}><dt>{e.label}</dt><dd><p>{e.use}</p><code>{e.path}</code></dd></div>
          ))}
          <div><dt>Notice archive</dt><dd><p>Upbit and Bithumb spot listing notices and their detection times.</p><code>cryptolisting.ws</code></dd></div>
          <div><dt>Solana RPC</dt><dd><p>Re-check selected transactions: success, slot and block time.</p><code>getTransaction (finalized)</code></dd></div>
        </dl>
      </section>

      <section id="status" className="doc-section">
        <h2>Status</h2>
        <dl className="status-list">
          <div><dt>Data build</dt><dd><BuildLine status={dataset} /></dd></div>
          <div><dt>New since first release</dt><dd><NewSinceLine status={dataset} /><PendingList status={dataset} /></dd></div>
          <div><dt>Coverage</dt><dd>{noticeTotal} archived spot listing notices ({Object.entries(noticeCounts).map(([name, n]) => `${n} ${name}`).join(", ")}), {noticeTimes[0]?.slice(0, 10) ?? "n/a"} to {noticeTimes.at(-1)?.slice(0, 10) ?? "n/a"}</dd></div>
          <div>
            <dt>Updates</dt>
            <dd>
              {dataset.daily
                ? <>Scheduled rebuilds run via GitHub Actions at {scheduleTime} daily{dataset.nextRunText ? ` (next scheduled run: ${dataset.nextRunText})` : ""}. Incremental updates add new archive notices, retry pending checks and preserve published events and exclusions.</>
                : <>This snapshot came from a {dataset.automated ? "manual GitHub Actions" : "manual"} build, not a scheduled rebuild. A GitHub Actions workflow is configured for {scheduleTime} daily and will preserve published events and exclusions once enabled.</>}
            </dd>
          </div>
          <div><dt>Live calls</dt><dd>None. Pages and share cards are static.</dd></div>
        </dl>
        <h2 className="doc-h2-spaced">Changelog</h2>
        {CHANGELOG.map((c) => (
          <div key={c.date} className="changelog-entry">
            <h3><time dateTime={c.date}>{c.date}</time></h3>
            <ul>{c.items.map((i) => <li key={i}>{i}</li>)}</ul>
          </div>
        ))}
        {REPO_URL && <p>Full history and the pipeline code are on <a href={REPO_URL} target="_blank" rel="noopener noreferrer">GitHub</a>.</p>}
      </section>
      </div>
      </div>
    </main>
  );
}
