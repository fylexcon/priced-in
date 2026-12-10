import Link from "next/link";
import { notFound } from "next/navigation";
import { getAllEvents, getEvent } from "@/lib/events";
import {
  formatSignedPercent,
  formatUsd,
  formatUtcTimestamp,
} from "@/lib/format";
import { Footer } from "@/app/components/Footer";

export function generateStaticParams() {
  return getAllEvents().map((event) => ({ slug: event.slug }));
}

function returnTone(value: number): string {
  if (value > 0) return "pos";
  if (value < 0) return "neg";
  return "";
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
  const solscanTxUrl = `https://solscan.io/tx/${event.first_buy_after.tx}`;

  return (
    <>
      <main className="main">
        <Link href="/" className="back-link">
          &larr; All events
        </Link>

        <header className="detail-header">
          <h1>
            {event.symbol} &mdash; {event.name}
          </h1>
          <p className="detail-meta">
            {event.exchange} listing notice &middot; {formatUtcTimestamp(event.t)}
          </p>
        </header>

        <div id="chart-placeholder" className="chart-placeholder">
          Price &amp; trade chart placeholder ({event.candles.length} candles
          loaded)
        </div>

        <div className="cards">
          <section className="card">
            <h2>Returns</h2>
            <dl>
              <dt>24h Before</dt>
              <dd className={returnTone(event.returns.pre_24h)}>
                {formatSignedPercent(event.returns.pre_24h)}
              </dd>
              <dt>1h Before</dt>
              <dd className={returnTone(event.returns.pre_1h)}>
                {formatSignedPercent(event.returns.pre_1h)}
              </dd>
              <dt>1h After</dt>
              <dd className={returnTone(event.returns.post_1h)}>
                {formatSignedPercent(event.returns.post_1h)}
              </dd>
              <dt>6h After</dt>
              <dd className={returnTone(event.returns.post_6h)}>
                {formatSignedPercent(event.returns.post_6h)}
              </dd>
            </dl>
          </section>

          <section className="card">
            <h2>Pre-Notice Hour</h2>
            <dl>
              <dt>Trades</dt>
              <dd>{event.pre_hour.trades}</dd>
              <dt>Buys</dt>
              <dd>{event.pre_hour.buys}</dd>
              <dt>Buy Volume</dt>
              <dd>{formatUsd(event.pre_hour.buy_usd)}</dd>
            </dl>
          </section>

          <section className="card">
            <h2>First Buy After Notice</h2>
            <dl>
              <dt>Delay</dt>
              <dd>{event.first_buy_after.seconds}s</dd>
              <dt>Size</dt>
              <dd>{formatUsd(event.first_buy_after.usd)}</dd>
              <dt>Transaction</dt>
              <dd className="mono">
                <a
                  href={solscanTxUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {event.first_buy_after.tx}
                </a>
              </dd>
            </dl>
          </section>

          <section className="card">
            <h2>Token &amp; Pool</h2>
            <dl>
              <dt>Slug</dt>
              <dd className="mono">{event.slug}</dd>
              <dt>Mint</dt>
              <dd className="mono">{event.mint}</dd>
              <dt>Pool</dt>
              <dd>
                {event.pool.name} ({event.pool.dex})
              </dd>
              <dt>Pool Address</dt>
              <dd className="mono">{event.pool.address}</dd>
            </dl>
          </section>
        </div>

        <div className="links-list">
          <a href={event.notice_url} target="_blank" rel="noopener noreferrer">
            Official listing notice
          </a>
          <a href={geckoTerminalUrl} target="_blank" rel="noopener noreferrer">
            Pool on GeckoTerminal
          </a>
          <a href={solscanTxUrl} target="_blank" rel="noopener noreferrer">
            First buy tx on Solscan
          </a>
        </div>
      </main>
      <Footer />
    </>
  );
}
