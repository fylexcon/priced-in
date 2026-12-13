import { MotionRoot } from "@/app/components/MotionRoot";
import { closeSegments } from "@/lib/trace.mjs";
import Link from "next/link";
import type { Metadata } from "next";
import archiveSnapshot from "@/data/snapshot.json";
import { getAllEvents, getExclusions, getStats, type ListingEvent } from "@/lib/events";
import { formatSignedPercent, formatUsd } from "@/lib/format";
import { CasePicker } from "./components/CasePicker";
import { getEventCardPath, describeBaselineCandle, buildXIntentUrl, resolveSiteOrigin } from "@/lib/share.mjs";
import { buildHeadline } from "@/lib/headline.mjs";
import { computeExactHourSensitivity } from "@/lib/sensitivity.mjs";
import { CoinGeckoBadge } from "./components/Footer";
import { FeedbackForm } from "./components/FeedbackForm";
import { SubscribeForm } from "./components/SubscribeForm";
import { DatasetStatusStrip, getDatasetStatus, scheduleTime } from "./components/DatasetStatus";
import { SETTLE_SECONDS } from "@/lib/live.mjs";
import { COINGECKO_ENDPOINTS, DEMO_VIDEO_URL } from "@/lib/site";

// The home page's X card is the dataset headline card; event pages keep their own cards.
export const metadata: Metadata = {
  twitter: {
    card: "summary_large_image",
    title: "Priced In — Upbit Solana Listing Moves",
    description: "Compare Solana DEX returns at one-hour cutoffs around Upbit listing detection and buys in the preceding hour and detection minute.",
    images: [{ url: "/summary-card.png", width: 1200, height: 675, alt: "Priced In headline card: how many Upbit listings moved more after archive detection than before, with median returns at one-hour cutoffs" }],
  },
};

function PriceTrace({ event, id }: { event: ListingEvent; id: string }) {
  const detection = Date.parse(event.t) / 1000;
  const windowSeconds = 2 * 3600;
  // Place each close at the end of its five-minute candle.
  const candles = event.candles
    .map(([open, , , , close]) => ({ time: open + 300, close }))
    .filter(({ time }) => Math.abs(time - detection) <= windowSeconds);
  if (!candles.length) return <p>No five-minute candles in this window.</p>;
  const closes = candles.map(({ close }) => close);
  const min = Math.min(...closes);
  const range = Math.max(...closes) - min || 1;
  const points = candles.map(({ time, close }) => ({
    time,
    x: Number(((time - detection + windowSeconds) / (2 * windowSeconds) * 580).toFixed(2)),
    y: Number((174 - (close - min) / range * 143).toFixed(2)),
  }));
  const segments = closeSegments(points);
  // The close nearest archive detection; marked once by a fading ring when the chart draws in.
  const key = points.reduce<{ x: number; y: number } | null>(
    (best, point) => (!best || Math.abs(point.x - 290) < Math.abs(best.x - 290) ? point : best),
    null
  );
  return (
    <svg className="price-trace" viewBox="0 0 580 202" role="img" aria-label={`${event.name} five-minute candle closes from two hours before to two hours after archive detection`}>
      <defs>
        <linearGradient id={id} x2="0%" y2="100%">
          <stop stopColor="#a36cff" stopOpacity=".32" />
          <stop offset="1" stopColor="#a36cff" stopOpacity="0" />
        </linearGradient>
        {/* Wipes the line in from the left; at rest it covers the whole chart. */}
        <clipPath id={`${id}-reveal`} clipPathUnits="userSpaceOnUse">
          <rect className="trace-reveal" x="-10" y="-10" width="600" height="222" />
        </clipPath>
      </defs>
      {[0, 40, 80, 120, 160, 200].map((y) => <line key={y} x1="0" x2="580" y1={y} y2={y} stroke="currentColor" />)}
      <line className="trace-detection" x1="290" x2="290" y1="0" y2="201" stroke="#c8a7ff" strokeWidth="2" />
      <g clipPath={`url(#${id}-reveal)`}>
        {segments.map(({ first, last, path }) => (
          <g key={first.time}>
            <path className="trace-area" d={`${path} V201 H${first.x} Z`} fill={`url(#${id})`} />
            <path className="trace-price" d={path} fill="none" stroke="#b288ff" strokeWidth="2.5" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
            <circle cx={first.x} cy={first.y} r="3.3" fill="#d6bfff" />
            {first !== last && <circle cx={last.x} cy={last.y} r="3.3" fill="#d6bfff" />}
          </g>
        ))}
      </g>
      {key && <circle className="trace-key" cx={key.x.toFixed(1)} cy={key.y.toFixed(1)} r="6" fill="none" stroke="#d9c2ff" strokeWidth="2" opacity="0" aria-hidden="true" />}
    </svg>
  );
}

export default function HomePage() {
  const events = getAllEvents();
  const stats = getStats(events);
  const exclusions = getExclusions();
  const featured = events.find((event) => event.slug === "sanc-upbit-2026-11-13");

  const examples = [featured, events.find((event) => event.symbol === "USELESS")]
    .filter((event): event is ListingEvent => !!event)
    .map((event) => ({
      name: event.name,
      symbol: event.symbol,
      slug: event.slug,
      before: formatSignedPercent(event.returns.pre_1h),
      after: formatSignedPercent(event.returns.post_1h),
      plot: <PriceTrace event={event} id={`trace-${event.slug}`} />,
    }));
  const baseline = featured ? describeBaselineCandle(featured) : null;
  const dataset = getDatasetStatus();
  const headline = buildHeadline(events);
  const sensitivity = computeExactHourSensitivity(events).strict;
  const summaryShareUrl = buildXIntentUrl(headline.shareText, `${resolveSiteOrigin()}/`);

  return (
    <main className="landing" id="main">
      <section className="landing-hero">
        <div className="hero-copy">
          <span className="study-kicker">Solana · Upbit listing study</span>
          <h1>Was it already<br /> <em>priced in?</em></h1>
          <p>Did Solana prices move before the news? Compare returns at one-hour cutoffs around the time the archive detected each Upbit notice.</p>
          {headline.pairs > 0 && (
            <p className="hero-finding">
              <strong>{headline.after} of {headline.pairs}</strong> listings moved more after archive detection than before.
              {sensitivity.pairs > 0 && (
                <span className="hero-finding-note">
                  Exact 60-minute windows: {sensitivity.after} of {sensitivity.pairs}
                  {sensitivity.droppedFromHeadline.length > 0 ? ` (${sensitivity.droppedFromHeadline.length} lack exact candles)` : ""}, {sensitivity.flipped.length} flip.{" "}
                  <Link href="/methodology#sensitivity">How we checked</Link>
                </span>
              )}
            </p>
          )}
          <div className="hero-ctas">
            <Link href="/app" className="primary-link">Explore {stats.count} events <span aria-hidden="true">→</span></Link>
            <Link href="/methodology" className="secondary-link">Read the methodology</Link>
          </div>
          <CoinGeckoBadge />
        </div>
        <div className="hero-market">
          <p className="sample-label">Sample medians · {stats.comparableCount} paired events</p>
          <div className="hero-metrics">
            <div><span>Median 1h before</span><strong>{formatSignedPercent(stats.medianPre1h)}</strong></div>
            <div><span>Median 1h after</span><strong>{formatSignedPercent(stats.medianPost1h)}</strong></div>
          </div>
          <CasePicker cases={examples} />
        </div>
      </section>
      <dl className="archive-strip" aria-label="Current dataset snapshot">
        <div><dt>Archived notices</dt><dd>{archiveSnapshot.notice_count}</dd></div>
        <div><dt>Eligible events</dt><dd>{stats.count}</dd></div>
        <div><dt>Paired events</dt><dd>{stats.comparableCount}</dd></div>
      </dl>
      <DatasetStatusStrip />
      <section className="landing-section" id="how-it-works">
        <h2>How it works</h2>
        <ol className="method-steps">
          <li><h3>Find the notice</h3><p>Use the time CryptoListing.ws detected each Upbit spot listing notice as the reference point.</p></li>
          <li><h3>Find the market</h3><p>Match the token to a Solana mint and rank CoinGecko’s three returned pools by pre-detection volume.</p></li>
          <li><h3>Measure both sides</h3><p>Use the latest completed five-minute candles. Count buys separately in the preceding hour and the detection minute.</p></li>
        </ol>
        <p className="section-more"><Link href="/methodology">Full methodology, limits and exclusions <span aria-hidden="true">→</span></Link></p>
      </section>
      {featured && (
        <section className="landing-section featured-event">
          <div>
            <p className="section-label">Share the evidence</p>
            <h2>{featured.name}</h2>
            <p>Download the chart with the detection time, returns, actual candle spans and detection-minute buys.</p>
            <dl className="featured-returns">
              <div><dt>1h before</dt><dd>{formatSignedPercent(featured.returns.pre_1h)}</dd></div>
              <div><dt>1h after</dt><dd>{formatSignedPercent(featured.returns.post_1h)}</dd></div>
            </dl>
            {baseline && <p>Baseline 5m candle closed at {baseline.closeUtc} ({baseline.ageText} before archive detection).</p>}
            <Link href={`/e/${featured.slug}`} className="primary-link">Open Sanctum event <span aria-hidden="true">→</span></Link>
            <a className="save-case" href={getEventCardPath(featured.slug)} download={`${featured.slug}.png`}>Download PNG ↓</a>
          </div>
          <figure>
            <a href={getEventCardPath(featured.slug)} aria-label="Open full Sanctum share card">
              <img width="1200" height="630" src={getEventCardPath(featured.slug)} alt="Sanctum event card with price chart and before and after returns" loading="lazy" />
            </a>
          </figure>
        </section>
      )}
      {DEMO_VIDEO_URL && (
        <section className="landing-section">
          <h2>Product demo</h2>
          <div className="demo-frame"><iframe src={DEMO_VIDEO_URL} title="Priced In demo video" loading="lazy" allowFullScreen /></div>
        </section>
      )}
      <section className="landing-section" id="data">
        <div className="landing-section-head"><h2>Data</h2><a className="primary-link" href="/events.csv" download>Download {stats.count} events · CSV ↓</a></div>
        <p>Each row includes the mint, pool, detection time, returns, buys, baseline close, actual candle spans, paired eligibility and the archived notice link. Empty cells mean missing data.</p>
        <div className="summary-share">
          <a href="/summary-card.png" aria-label="Open the dataset headline card">
            <img width="1200" height="675" src="/summary-card.png" alt={`Priced In headline card: ${headline.claim} Median ${headline.preText} at the 1h cutoff before and ${headline.postText} at the 1h cutoff after.`} loading="lazy" />
          </a>
          <div>
            <p className="section-label">Share the headline</p>
            <p>{headline.claim} The card is rebuilt with the data.</p>
            <div className="hero-ctas">
              <a className="primary-link" href={summaryShareUrl} target="_blank" rel="noopener noreferrer">Share on X <span aria-hidden="true">↗</span></a>
              <a className="secondary-link" href="/summary-card.png" download="priced-in-headline.png">Download card ↓</a>
            </div>
          </div>
        </div>
        <dl className="endpoint-list">
          {COINGECKO_ENDPOINTS.map(({ label, path, use }) => (
            <div key={path}><dt>{label}</dt><dd><p>{use}</p><code>{path}</code></dd></div>
          ))}
        </dl>
        <p className="section-more">Plus the CryptoListing.ws notice archive and Solana RPC checks. <Link href="/methodology#data-sources">All sources <span aria-hidden="true">→</span></Link></p>
      </section>
      <section className="landing-section faq" id="faq">
        <h2>Frequently asked questions</h2>
        <details><summary>What does Priced In measure?</summary><p>We compare Solana DEX returns at one-hour cutoffs before and after the archive detected each Upbit listing notice. We separately total buys across the token’s Solana pools in the preceding hour and in the first 60 seconds from detection.</p></details>
        <details><summary>Where does the data come from?</summary><p>Notice times come from the CryptoListing.ws archive. Token matching, pools, price candles and historical trades come from the CoinGecko API. Selected transactions are re-checked on Solana mainnet. Each event is computed once at build time and committed with the site; pages make no live calls. See <Link href="/methodology#data-sources">data sources</Link>.</p></details>
        <details><summary>What does archive detection mean?</summary><p>T is the timestamp when CryptoListing.ws detected the Upbit spot listing notice in its archive. The exchange’s signed publish timestamp is unavailable.</p></details>
        <details><summary>How are the returns calculated?</summary><p>We use the latest completed five-minute candle at each cutoff and at detection (T). Closes can be up to 30 minutes old at the one-hour cutoffs and three hours old at the 24-hour cutoff. Actual spans can differ. Each event shows the baseline age and exact close times.</p></details>
        <details><summary>Which events are included in the medians?</summary><p>The paired comparison uses {stats.comparableCount} events with returns at both one-hour cutoffs. Across all {stats.post1hCount} events with a return after detection, the median was {formatSignedPercent(stats.medianPost1hAll)}.</p></details>
        <details><summary>Where can the sample miss activity?</summary><p>Token matching uses current CoinGecko coin and Upbit ticker state. Pool selection ranks only CoinGecko’s top three currently returned Solana pools, with a minimum of {formatUsd(exclusions.rules.min_pre24h_pool_volume_usd)} in pre-detection volume. Delisted markets and historical pools outside that shortlist can be missed.</p></details>
        <details><summary>Can a buy establish prior knowledge?</summary><p>Trading records show timing. Buys in the block second containing T cannot be ordered relative to archive detection. Buying before an announcement is not proof of prior knowledge.</p></details>
        <details><summary>How fresh is the data?</summary><p>The data covers {archiveSnapshot.notice_count} archived Upbit notices and was last rebuilt {dataset.builtAtText} ({dataset.daily ? `scheduled rebuild, daily at ${scheduleTime}` : dataset.automated ? "manual GitHub Actions build" : "manual build"}). {dataset.daily ? `Scheduled runs check new listings for market data once they are at least ${SETTLE_SECONDS / 3600} hours old.` : `No scheduled rebuild has been recorded in this snapshot yet; once enabled, the rebuild workflow checks new listings for market data once they are at least ${SETTLE_SECONDS / 3600} hours old.`} The <Link href="/methodology#status">status section</Link> lists the build source, pending notices and changes.</p></details>
        <details><summary>Is this financial advice?</summary><p>No. Priced In is a research tool about the timing of past moves in a small sample. It is not a trading signal, and nothing here is a recommendation to buy or sell anything.</p></details>
        <details><summary>Why only Solana and only Upbit?</summary><p>Upbit notices are a clear, timestamped event, and Solana DEX trades are public and fine-grained enough to measure around them. Other exchanges and chains are not covered yet.</p></details>
      </section>
      <section className="landing-section contact-grid" id="feedback">
        <div>
          <h2>Didn&apos;t find your answer?</h2>
          <p>Tell us what is unclear, wrong or missing. A rating and a short message are enough.</p>
          <FeedbackForm />
        </div>
        <div id="updates">
          <h2 className="h2-small">Get updates</h2>
          <p>Hear when new listings, exchanges or chains are added.</p>
          <SubscribeForm />
        </div>
      </section>
      <MotionRoot />
    </main>
  );
}
