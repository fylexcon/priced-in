import { MotionRoot } from "@/app/components/MotionRoot";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getAllEvents, getEvent } from "@/lib/events";
import {
  formatChainName,
  formatCount,
  formatSignedPercent,
  formatUsd,
  formatUtcTimestampWithSeconds,
  returnTone,
  shortenAddress,
} from "@/lib/format";
import {
  buildEventCardAlt,
  buildEventMetadataDescription,
  buildEventTitle,
  buildShareText,
  describeBaselineCandle,
  describeReturnWindow,
  getEventCardPath,
  getEventPagePath,
  resolveSiteOrigin,
} from "@/lib/share.mjs";
import { CandleChart } from "@/app/components/CandleChart";
import { ShareCardActions } from "@/app/components/ShareCardActions";

export function generateStaticParams() {
  return getAllEvents().map((event) => ({ slug: event.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const event = getEvent(slug);
  if (!event) {
    return { title: "Event Not Found — Priced In" };
  }

  const title = buildEventTitle(event);
  const description = buildEventMetadataDescription(event);
  const pagePath = getEventPagePath(event.slug);

  return {
    title,
    description,
    alternates: {
      canonical: pagePath,
    },
    openGraph: {
      title,
      description,
      type: "website",
      url: pagePath,
      siteName: "Priced In",
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
    },
  };
}

export default async function EventPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const event = getEvent(slug);

  if (!event) {
    notFound();
  }

  const geckoTerminalUrl = `https://www.geckoterminal.com/solana/pools/${event.pool.address}`;
  const solscanMintUrl = `https://solscan.io/token/${event.mint}`;
  const topBuyers = (event.pre_hour?.buyers ?? []).slice(0, 10);
  const fallbackOrigin = resolveSiteOrigin();
  const shareText = buildShareText(event);
  const cardPath = getEventCardPath(event.slug);
  const cardAlt = buildEventCardAlt(event);
  const baseline = describeBaselineCandle(event);

  return (
    <main className="main event-page" id="main">
      <Link href="/app" className="back-link">
        &larr; All Upbit listings
      </Link>

      <header className="detail-header">
        <div className="detail-title-row">
          <h1>
            {event.symbol} <span className="detail-name">{event.name}</span>
          </h1>
          {event.bridged && (
            <span className="bridged-tag">
              bridged from {formatChainName(event.native_chain)}
            </span>
          )}
        </div>
        <p className="detail-meta">
          {event.exchange} spot listing &middot; archive detection{" "}
          <span className="mono-inline">
            {formatUtcTimestampWithSeconds(event.t)}
          </span>
        </p>

        <p className="event-headline">
          {event.symbol} moved{" "}
          <span className={returnTone(event.returns.pre_1h)}>
            {formatSignedPercent(event.returns.pre_1h)}
          </span>{" "}
          in the hour before {event.exchange} listing archive detection and{" "}
          <span className={returnTone(event.returns.post_1h)}>
            {formatSignedPercent(event.returns.post_1h)}
          </span>{" "}
          in the hour after.
        </p>
        {baseline && (
          <p className="note">
            Baseline 5m candle closed at{" "}
            <span className="mono-inline">{baseline.closeUtc}</span> (
            {baseline.ageText} before archive detection).
          </p>
        )}

        <ShareCardActions
          slug={event.slug}
          symbol={event.symbol}
          shareText={shareText}
          fallbackOrigin={fallbackOrigin}
        />
      </header>

      <CandleChart
        candles={event.candles}
        noticeTimeIso={event.t}
        priceBefore={event.returns.price_before}
        symbol={event.symbol}
      />

      <section className="section" aria-label="Window returns">
        <div className="returns-grid">
          <div className="stat-tile">
            <span className="stat-label">24h Before</span>
            <span className={`stat-value ${returnTone(event.returns.pre_24h)}`}>
              {formatSignedPercent(event.returns.pre_24h)}
            </span>
            <span className="stat-meta">
              {describeReturnWindow(event, "pre_24h")}
            </span>
          </div>
          <div className="stat-tile">
            <span className="stat-label">1h Before</span>
            <span className={`stat-value ${returnTone(event.returns.pre_1h)}`}>
              {formatSignedPercent(event.returns.pre_1h)}
            </span>
            <span className="stat-meta">
              {describeReturnWindow(event, "pre_1h")}
            </span>
          </div>
          <div className="stat-tile">
            <span className="stat-label">1h After</span>
            <span className={`stat-value ${returnTone(event.returns.post_1h)}`}>
              {formatSignedPercent(event.returns.post_1h)}
            </span>
            <span className="stat-meta">
              {describeReturnWindow(event, "post_1h")}
            </span>
          </div>
          <div className="stat-tile">
            <span className="stat-label">6h After</span>
            <span className={`stat-value ${returnTone(event.returns.post_6h)}`}>
              {formatSignedPercent(event.returns.post_6h)}
            </span>
            <span className="stat-meta">
              {describeReturnWindow(event, "post_6h")}
            </span>
          </div>
        </div>
      </section>

      <section className="callout-card" aria-label="Detection minute activity">
        <div className="callout-primary">
          {event.first_minute ? (
            <>
              Detection minute [T, T+60s):{" "}
              <strong>{formatCount(event.first_minute.buys)} buys</strong>,{" "}
              <strong>{formatUsd(event.first_minute.usd)}</strong> (
              {formatUsd(event.first_minute.same_second_usd)} in the detection
              block second T, which can&apos;t be ordered against archive
              detection)
            </>
          ) : (
            <>Detection minute [T, T+60s): n/a</>
          )}
        </div>
        <div className="callout-meta">
          <span>
            Pre-hour buys:{" "}
            <strong>{formatCount(event.pre_hour?.buys ?? null)}</strong> (
            {formatUsd(event.pre_hour?.buy_usd ?? null)} across{" "}
            {formatCount(event.pre_hour?.trades ?? null)} trades)
          </span>
          {event.first_buy_after ? (
            <span>
              First observed buy in [T+1s, T+59s]:{" "}
              <strong>+{event.first_buy_after.seconds}s</strong> (
              {formatCount(event.first_buy_after.buys)} buys,{" "}
              {formatUsd(event.first_buy_after.usd)}; largest{" "}
              <a
                href={`https://solscan.io/tx/${event.first_buy_after.tx}`}
                target="_blank"
                rel="noopener noreferrer"
                className="mono-inline"
              >
                {shortenAddress(event.first_buy_after.tx, 5, 4)}
              </a>
              )
            </span>
          ) : event.first_minute ? (
            <span>No buys observed in [T+1s, T+59s]</span>
          ) : (
            <span>First observed buy in [T+1s, T+59s]: n/a</span>
          )}
          {event.rpc_checks && event.rpc_checks.length > 0 ? (
            <span title="Each tx re-read from Solana (getTransaction, finalized): succeeded, and its block time is on the stated side of T">
              Checked on Solana:{" "}
              <strong>
                {event.rpc_checks.filter((c) => c.ok && c.block_time_matches).length}/{event.rpc_checks.length}
              </strong>{" "}
              key transactions
            </span>
          ) : null}
        </div>
      </section>

      <section className="section" aria-label="Top pre-hour buyers">
        <div className="section-head">
          <h2>Top Pre-Hour Buyers</h2>
          <span className="section-hint">
            Top {topBuyers.length} wallets by USD buy volume in [T-1h, T)
          </span>
        </div>

        {topBuyers.length === 0 ? (
          <div className="empty-box">
            No pre-hour buyers recorded in the hour before archive detection.
          </div>
        ) : (
          <div className="table-wrap">
            <table className="buyers-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th title="Transaction sender as reported by CoinGecko">Sender</th>
                  <th className="num">Buy Volume</th>
                  <th className="num">Txs</th>
                  <th>First Tx</th>
                </tr>
              </thead>
              <tbody>
                {topBuyers.map((buyer, index) => {
                  const firstTx = buyer.txs[0] ?? null;
                  return (
                    <tr key={buyer.wallet}>
                      <td className="rank-cell">{index + 1}</td>
                      <td className="mono-cell">
                        <a
                          href={`https://solscan.io/account/${buyer.wallet}`}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          {shortenAddress(buyer.wallet, 5, 5)}
                        </a>
                      </td>
                      <td className="num">{formatUsd(buyer.usd)}</td>
                      <td className="num">{formatCount(buyer.txs.length)}</td>
                      <td className="mono-cell">
                        {firstTx ? (
                          <a
                            href={`https://solscan.io/tx/${firstTx}`}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            {shortenAddress(firstTx, 6, 5)}
                          </a>
                        ) : (
                          "n/a"
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <p className="note">
          Buying before an announcement is not proof of prior knowledge.
        </p>
      </section>

      <section className="section share-card-section" aria-label="Share card preview">
        <div className="section-head">
          <h2>Share Card</h2>
          <span className="section-hint">
            Static 1200&times;630 PNG &middot; Open Graph &amp; X preview
          </span>
        </div>
        <div className="share-preview-card">
          <a
            href={cardPath}
            target="_blank"
            rel="noopener noreferrer"
            className="share-preview-link"
          >
            <img
              src={cardPath}
              alt={cardAlt}
              width={1200}
              height={630}
              loading="lazy"
              className="share-preview-img"
            />
          </a>
          <div className="share-preview-footer">
            <a
              href={cardPath}
              download={`${event.slug}-priced-in.png`}
              className="share-btn share-btn-primary"
            >
              Download PNG
            </a>
            <a
              href={cardPath}
              target="_blank"
              rel="noopener noreferrer"
              className="share-btn"
            >
              Open full PNG ↗
            </a>
          </div>
        </div>
      </section>

      <section className="section links-card" aria-label="External links">
        <h2>References</h2>
        <div className="links-grid">
          <a
            href={event.notice_url}
            target="_blank"
            rel="noopener noreferrer"
            className="ref-link"
          >
            <span className="ref-label">Archive Notice Record</span>
            <span className="ref-value">CryptoListing.ws ↗</span>
          </a>
          <a
            href={geckoTerminalUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="ref-link"
          >
            <span className="ref-label">Primary Pool ({event.pool.dex})</span>
            <span className="ref-value">
              {event.pool.name} &middot;{" "}
              {shortenAddress(event.pool.address, 5, 4)} ↗
            </span>
          </a>
          <a
            href={solscanMintUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="ref-link"
          >
            <span className="ref-label">Solana Mint</span>
            <span className="ref-value mono-inline">
              {shortenAddress(event.mint, 6, 6)} ↗
            </span>
          </a>
        </div>
      </section>
      <MotionRoot />
    </main>
  );
}
