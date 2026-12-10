import { getAllEvents, getExclusions, getStats } from "@/lib/events";
import {
  formatSignedPercent,
  formatUsd,
  formatUtcDate,
  returnTone,
} from "@/lib/format";
import { EventsTable, type EventTableRow } from "./components/EventsTable";

export default function HomePage() {
  const events = getAllEvents();
  const stats = getStats(events);
  const exclusions = getExclusions();

  const rows: EventTableRow[] = events.map((event) => ({
    slug: event.slug,
    symbol: event.symbol,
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

  return (
    <main className="main">
      <header className="site-header">
        <div className="brand-row">
          <span className="brand-badge">Priced In</span>
          <span className="brand-meta">Upbit &times; Solana DEX</span>
        </div>
        <h1 className="hero-headline">
          Across {stats.comparableCount} paired events in our {stats.count}
          -token eligible archived sample, the median 1h move before archive
          detection was{" "}
          <span className={returnTone(stats.medianPre1h)}>
            {formatSignedPercent(stats.medianPre1h)}
          </span>
          ; in the hour after,{" "}
          <span className={returnTone(stats.medianPost1h)}>
            {formatSignedPercent(stats.medianPost1h)}
          </span>
          .
        </h1>
        <p className="site-subtitle">
          Tracking Solana DEX price action and onchain buys around Upbit spot
          listing archive detections.
        </p>

        <div className="stats-strip">
          <div className="stat-tile">
            <span className="stat-label">
              Median 1h Before (n={stats.comparableCount})
            </span>
            <span className={`stat-value ${returnTone(stats.medianPre1h)}`}>
              {formatSignedPercent(stats.medianPre1h)}
            </span>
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
          </div>
          <div className="stat-tile">
            <span className="stat-label">Detection-Min Buys Total</span>
            <span className="stat-value">
              {formatUsd(stats.totalFirstMinuteUsd)}
            </span>
          </div>
        </div>
      </header>

      <section className="section" aria-label="Listing events table">
        <div className="section-head">
          <h2>Listing Events ({stats.count})</h2>
          <span className="section-hint">
            Open a token for its chart and buyers. Scroll the table for more columns.
          </span>
        </div>
        <EventsTable rows={rows} />
      </section>

      <section className="section" aria-label="Excluded notices">
        <details className="exclusions-box">
          <summary className="exclusions-summary">
            <span>Excluded notices ({sortedExcluded.length})</span>
            <span className="summary-hint">Click to inspect</span>
          </summary>
          <div className="exclusions-body">
            <div className="table-wrap table-wrap-inner">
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
          </div>
        </details>
      </section>

      <section className="section method-card" aria-label="Methodology">
        <h2>Method</h2>
        <ul className="method-list">
          <li>
            <strong>Archive detection time (T):</strong> Timestamp when the
            Upbit spot listing notice was detected by the{" "}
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
            <strong>Candles &amp; returns:</strong> Completed 5-minute OHLCV
            candles only, up to 30 minutes stale at 1h cutoffs (3 hours at 24h).
            Pre-detection baselines never peek into the candle containing T;
            baseline close age and candle spans are shown per event, and missing
            windows are shown as <code>n/a</code>.
          </li>
          <li>
            <strong>Onchain buys:</strong> Aggregated from CoinGecko onchain
            trade history across Solana pools for the token&apos;s mint.
            Detection-minute totals cover <code>[T, T+60s)</code> including the
            detection block second <code>T</code> (when trade order relative to
            detection is unknown); first observed buy searches{" "}
            <code>[T+1s, T+59s]</code>.
          </li>
          <li>
            <strong>Limitations (survivorship &amp; pool selection):</strong>{" "}
            Token matching uses current CoinGecko coin and Upbit ticker state,
            and pool selection ranks only CoinGecko&apos;s top 3 currently
            returned Solana pools, so delisted markets or historical pools
            outside that shortlist can be excluded or missed.
          </li>
        </ul>
        <p className="caveat">
          Buying before an announcement is not proof of prior knowledge.
        </p>
      </section>
    </main>
  );
}
