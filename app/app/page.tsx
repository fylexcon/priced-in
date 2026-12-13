import type { Metadata } from "next";
import Link from "next/link";
import { getAllEvents, getExclusions, getStats } from "@/lib/events";
import { computeExactHourSensitivity } from "@/lib/sensitivity.mjs";
import { FeedbackForm } from "../components/FeedbackForm";
import {
  formatSignedPercent,
  formatUsd,
  formatUtcDate,
  returnTone,
} from "@/lib/format";
import { PairedReturnsChart } from "./PairedReturnsChart";
import { EventsTable, type EventTableRow } from "../components/EventsTable";
import styles from "./DashboardPage.module.css";

export const metadata: Metadata = {
  title: "Listing events — Priced In",
  description: "Compare Solana DEX returns at one-hour cutoffs around Upbit and Bithumb archive detection and buys in the preceding hour and detection minute.",
};

export default function DashboardPage() {
  const events = getAllEvents();
  const stats = getStats(events);
  const sensitivity = computeExactHourSensitivity(events);
  const exclusions = getExclusions();

  const rows: EventTableRow[] = events.map((event) => ({
    slug: event.slug,
    // Tokens can be listed on more than one exchange; name the exchange so rows stay distinct.
    symbol: event.exchange && event.exchange !== "Upbit" ? `${event.symbol} · ${event.exchange}` : event.symbol,
    name: event.name,
    t: event.t,
    bridged: event.bridged,
    native_chain: event.native_chain,
    pre_1h: event.returns.pre_1h,
    post_1h: event.returns.post_1h,
    post_6h: event.returns.post_6h,
    pre_hour_buy_usd: event.pre_hour?.buy_usd ?? null,
    first_minute_usd: event.first_minute?.usd ?? null,
  }));

  const sortedExcluded = [...exclusions.excluded].sort((a, b) => {
    const ta = a.t ? Date.parse(a.t) : 0;
    const tb = b.t ? Date.parse(b.t) : 0;
    return tb - ta;
  });

  const movedMoreBeforeSymbols = rows
    .filter(
      (row) =>
        row.pre_1h !== null &&
        row.post_1h !== null &&
        Math.abs(row.pre_1h) > Math.abs(row.post_1h)
    )
    .map((row) => row.symbol);

  return (
    <main className="main dashboard" id="main">
      <header className="site-header">
        <p className="section-label">Solana · Upbit and Bithumb archives</p>
        <h1>Listing events</h1>
        <p className="site-subtitle">
          Compare Solana DEX returns at one-hour cutoffs around archive detection of Upbit and Bithumb listing notices.
          Candle spans vary. Both returns are available for {stats.comparableCount} of {stats.count} events.
        </p>

        <nav className={styles.jumpNav} aria-label="On this page">
          <a href="#paired-returns" className={styles.jumpPrimary}>
            <span>Compare returns</span>
            <span aria-hidden="true">↓</span>
          </a>
          <a href="#events-table" className={styles.jumpLink}>
            Events table ({stats.count})
          </a>
          <a href="#excluded-notices" className={styles.jumpLink}>
            Excluded ({sortedExcluded.length})
          </a>
          <a href="#method" className={styles.jumpLink}>
            Method
          </a>
          <a className={styles.jumpLink} href="/events.csv" download>Export CSV</a>
        </nav>

        <div className="stats-strip">
          <div className="stat-tile">
            <span className="stat-label">
              Median 1h Before (n={stats.comparableCount})
            </span>
            <span className={`stat-value ${returnTone(stats.medianPre1h)}`}>
              {formatSignedPercent(stats.medianPre1h)}
            </span>
            <span className="stat-meta">before archive detection</span>
          </div>
          <div className="stat-tile">
            <span className="stat-label">
              Median 1h After (n={stats.comparableCount})
            </span>
            <span className={`stat-value ${returnTone(stats.medianPost1h)}`}>
              {formatSignedPercent(stats.medianPost1h)}
            </span>
            {stats.post1hCount !== stats.comparableCount && (
              <span className="stat-meta">
                all {stats.post1hCount}:{" "}
                {formatSignedPercent(stats.medianPost1hAll)}
              </span>
            )}
          </div>
          <div className="stat-tile">
            <span className="stat-label">Moved More Before</span>
            <span className="stat-value">
              {stats.movedMoreBefore}
              <span className="stat-sub"> / {stats.comparableCount}</span>
            </span>
            {movedMoreBeforeSymbols.length > 0 && (
              <span className="stat-meta">
                {movedMoreBeforeSymbols.join(", ")}
              </span>
            )}
          </div>
          <div className="stat-tile">
            <span className="stat-label">First-minute buys</span>
            <span className="stat-value">
              {formatUsd(stats.totalFirstMinuteUsd)}
            </span>
            <span className="stat-meta">from detection through the next 60s · {rows.filter((row) => row.first_minute_usd !== null).length} events</span>
          </div>
        </div>
      </header>

      <section
        className={`section ${styles.anchorSection}`}
        id="events-table"
        aria-label="Listing events table"
      >
        <div className="section-head">
          <h2>Eligible events ({stats.count})</h2>
          <span className="section-hint">
            Sort any column, or open a token for its 5m chart and onchain buys.
            <span className="table-scroll-hint">Scroll for archive dates and buy volumes.</span>
          </span>
        </div>
        <EventsTable rows={rows} />
      </section>

      <PairedReturnsChart rows={rows} />

      <section
        className={`section ${styles.anchorSection}`}
        id="excluded-notices"
        aria-labelledby="excluded-heading"
      >
        <h2 id="excluded-heading">Excluded notices ({sortedExcluded.length})</h2>
        <p>
          Each row gives the reason we left a notice out of the sample.
          Select a ticker to read the archived notice or see the <Link href="/methodology">selection rules</Link>.
        </p>
        <div className="table-wrap exclusions-scroll" tabIndex={0} role="region" aria-label="Excluded notices and reasons">
          <table className="exclusions-table">
            <thead>
              <tr>
                <th>Ticker</th>
                <th>Date (UTC)</th>
                <th>Reason</th>
              </tr>
            </thead>
            <tbody>
              {sortedExcluded.map((item, idx) => (
                <tr
                  key={`${item.ticker ?? "unknown"}-${item.t ?? idx}-${idx}`}
                >
                  <td className="mono-cell">
                    {item.source && item.ticker ? (
                      <a
                        href={item.source}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {item.ticker}
                      </a>
                    ) : (
                      item.ticker ?? "n/a"
                    )}
                  </td>
                  <td className="mono-cell">{formatUtcDate(item.t)}</td>
                  <td className="reason-cell">{item.reason}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section
        className={`section method-card ${styles.anchorSection}`}
        id="method"
        aria-label="Methodology"
      >
        <h2>Method</h2>
        <ul className="method-list">
          <li>
            <strong>Archive detection time (T):</strong> Timestamp when the
            exchange&apos;s spot listing notice was detected by the{" "}
            <a
              href="https://cryptolisting.ws"
              target="_blank"
              rel="noopener noreferrer"
            >
              CryptoListing.ws
            </a>{" "}
            archive (not an exchange-signed publish timestamp).
          </li>
          <li>
            <strong>Pool selection:</strong> Highest-volume Solana DEX pool in
            the 24 hours before T, requiring at least{" "}
            {formatUsd(exclusions.rules.min_pre24h_pool_volume_usd)} in pre-24h
            volume. Stablecoins, non-Solana tokens, ambiguous unmatched tickers,
            and repeat market notices are excluded.
          </li>
          <li>
            <strong>Candles &amp; returns:</strong> We use the latest completed
            five-minute candle at each cutoff. Closes can be up to 30 minutes
            old (3 hours at the 24h cutoff), so actual spans vary. Each event
            shows the baseline age and close times. Missing returns show as <code>n/a</code>.
            Restricting to exact 60-minute windows without stale candles leaves{" "}
            {sensitivity.strict.after} of {sensitivity.strict.pairs} moving more after (
            {sensitivity.strict.flipped.length} flipped; see the{" "}
            <Link href="/methodology#sensitivity">sensitivity check</Link>).
          </li>
          <li>
            <strong>Onchain buys:</strong> Aggregated from CoinGecko onchain
            trade history across Solana pools for the token&apos;s mint.
            We count buys in the preceding hour <code>[T-1h, T)</code> and
            the detection minute <code>[T, T+60s)</code>. The latter includes the
            detection block second <code>T</code> (when trade order relative to
            detection is unknown); first observed buy searches{" "}
            <code>[T+1s, T+59s]</code>.
          </li>
          <li>
            <strong>Limitations (survivorship &amp; pool selection):</strong>{" "}
            Token matching uses current CoinGecko coin and exchange ticker state,
            and pool selection ranks only CoinGecko&apos;s top 3 currently
            returned Solana pools, so delisted markets or historical pools
            outside that shortlist can be excluded or missed.
          </li>
        </ul>
        <p className="caveat">
          Buying before an announcement is not proof of prior knowledge.
        </p>
        <p><Link href="/methodology">Full methodology, limits and changelog →</Link></p>
      </section>

      <section className="section" id="feedback" aria-labelledby="app-feedback-title">
        <div className="section-head">
          <h2 id="app-feedback-title">Feedback</h2>
          <span className="section-hint">Spotted something wrong or missing? Tell us.</span>
        </div>
        <FeedbackForm compact />
      </section>
    </main>
  );
}
