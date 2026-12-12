import { MotionRoot } from "@/app/components/MotionRoot";
import type { Metadata } from "next";
import Link from "next/link";
import archiveSnapshot from "@/data/snapshot.json";
import notices from "@/data/notices.upbit.json";
import { getAllEvents, getExclusions, getStats } from "@/lib/events";
import { formatUsd } from "@/lib/format";
import { COINGECKO_ENDPOINTS, REPO_URL } from "@/lib/site";
import { CoinGeckoBadge } from "../components/Footer";

export const metadata: Metadata = {
  title: "Methodology — Priced In",
  description: "How Priced In picks events, pools and windows, what it measures, its data sources and its limits.",
};

// Dated entries from the project's commit history. Facts only.
const CHANGELOG: { date: string; items: string[] }[] = [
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

export default function MethodologyPage() {
  const events = getAllEvents();
  const stats = getStats(events);
  const exclusions = getExclusions();
  const reasons = Object.entries(
    exclusions.excluded.reduce<Record<string, number>>((acc, x) => {
      acc[x.reason] = (acc[x.reason] ?? 0) + 1;
      return acc;
    }, {}),
  ).sort((a, b) => b[1] - a[1]);
  const rpcChecks = events.flatMap((e) => e.rpc_checks ?? []);
  const rpcOk = rpcChecks.filter((c) => c.ok && c.block_time_matches).length;
  const noticeTimes = (notices as { t?: string }[]).map((n) => n.t).filter((t): t is string => Boolean(t)).sort();
  const builtAt = new Date(archiveSnapshot.built_at).toISOString().replace("T", " ").slice(0, 16) + " UTC";

  return (
    <main className="main doc-page" id="main">
      <p className="section-label">Methodology</p>
      <h1>How Priced In measures a listing</h1>
      <p className="doc-lead">
        Each event compares a Solana token&apos;s DEX price in equal windows before and after an Upbit spot listing
        notice was detected. Everything below is computed once, at build time, from a fixed snapshot. The site makes no
        live API calls.
      </p>

      <nav className="doc-toc" aria-label="On this page">
        <a href="#reference-time">Reference time</a>
        <a href="#selection">Event and pool selection</a>
        <a href="#returns">Returns</a>
        <a href="#buys">Onchain buys</a>
        <a href="#limits">Limits</a>
        <a href="#data-sources">Data sources</a>
        <a href="#status">Status &amp; changelog</a>
      </nav>

      <section id="reference-time" className="doc-section">
        <h2>Reference time (T)</h2>
        <p>
          T is the moment the <a href="https://cryptolisting.ws" target="_blank" rel="noopener noreferrer">CryptoListing.ws</a>{" "}
          archive detected the Upbit notice. It is not an exchange-signed publish time, which isn&apos;t available.
          Upbit may have published slightly earlier, so &ldquo;before T&rdquo; can include a short period after
          publication.
        </p>
      </section>

      <section id="selection" className="doc-section">
        <h2>Event and pool selection</h2>
        <ul>
          <li>Only {exclusions.rules.exchange} &ldquo;{exclusions.rules.notice_type}&rdquo; notices; the first notice per ticker.</li>
          <li>The ticker must map to a CoinGecko coin with a Solana mint, and that coin must have an Upbit market on CoinGecko. Same-ticker tokens without one are dropped.</li>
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
              <tr><td><strong>Eligible events</strong></td><td className="num"><strong>{stats.count}</strong></td></tr>
              <tr><td><strong>Archived notices screened</strong></td><td className="num"><strong>{archiveSnapshot.notice_count}</strong></td></tr>
            </tbody>
          </table>
        </div>
        <p>Every exclusion is listed with its source notice on the <Link href="/app">events page</Link>.</p>
      </section>

      <section id="returns" className="doc-section">
        <h2>Returns</h2>
        <ul>
          <li>Prices come from completed five-minute USD candles of the chosen pool. A candle counts at a cutoff only once it has closed.</li>
          <li>The baseline is the last candle that closed before T, so it never includes the candle containing T. Each event shows how long before T it closed.</li>
          <li>Windows: 24h before, 1h before, 1h after and 6h after T. A price may be at most 30 minutes stale (3 hours for the 24h cutoff); otherwise the return shows <code>n/a</code>.</li>
          <li>The landing medians use the {stats.comparableCount} events that have both one-hour windows, so before and after are compared on the same events.</li>
        </ul>
      </section>

      <section id="buys" className="doc-section">
        <h2>Onchain buys</h2>
        <ul>
          <li>Trades come from CoinGecko&apos;s historical trades for the token&apos;s mint across all its Solana pools.</li>
          <li>Pool legs of one transaction are netted by token amount. A transaction is a buy only if the sender ends up with more of the token, so routing and round trips don&apos;t count.</li>
          <li>Solana block times have one-second resolution. Buys in the block second containing T can&apos;t be ordered against detection, so they are shown separately. The first observed buy after T is reported as a group for its second.</li>
          <li>A trade window that hit an API error or page limit is not published. In this snapshot all windows were complete.</li>
          <li>&ldquo;Sender&rdquo; is the transaction sender CoinGecko reports, not a verified owner.</li>
          <li>Key transactions were re-read from Solana mainnet (<code>getTransaction</code>, finalized): {rpcOk} of {rpcChecks.length} succeeded and sit on the stated side of T.</li>
        </ul>
        <p className="caveat">Buying before an announcement is not proof of prior knowledge.</p>
      </section>

      <section id="limits" className="doc-section">
        <h2>Limits</h2>
        <ul>
          <li>Small sample: {stats.count} eligible events, {stats.comparableCount} with both one-hour windows. Medians describe this sample, not listings in general.</li>
          <li>Survivorship: matching uses today&apos;s CoinGecko coin and Upbit ticker data, and only today&apos;s top three pools. Delisted markets and older pools can be missed.</li>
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
          <div><dt>Notice archive</dt><dd><p>Upbit spot listing notices and their detection times.</p><code>cryptolisting.ws</code></dd></div>
          <div><dt>Solana RPC</dt><dd><p>Re-check selected transactions: success, slot and block time.</p><code>getTransaction (finalized)</code></dd></div>
        </dl>
      </section>

      <section id="status" className="doc-section">
        <h2>Status</h2>
        <dl className="status-list">
          <div><dt>Data snapshot</dt><dd>Built {builtAt} · {archiveSnapshot.complete ? "complete" : "incomplete"}</dd></div>
          <div><dt>Coverage</dt><dd>{archiveSnapshot.notice_count} archived Upbit spot listing notices, {noticeTimes[0]?.slice(0, 10) ?? "n/a"} to {noticeTimes.at(-1)?.slice(0, 10) ?? "n/a"}</dd></div>
          <div><dt>Updates</dt><dd>Manual. The snapshot is rebuilt with the pipeline in the repository, then redeployed.</dd></div>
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
      <MotionRoot />
    </main>
  );
}
