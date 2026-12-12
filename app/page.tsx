import Link from "next/link";
import archiveSnapshot from "@/data/snapshot.json";
import { getAllEvents, getExclusions, getStats, type ListingEvent } from "@/lib/events";
import { formatSignedPercent, formatUsd } from "@/lib/format";
import { describeBaselineCandle } from "@/lib/share.mjs";
import { CoinGeckoBadge } from "./components/Footer";
import { FeedbackForm } from "./components/FeedbackForm";
import { SubscribeForm } from "./components/SubscribeForm";
import { COINGECKO_ENDPOINTS, DEMO_VIDEO_URL } from "@/lib/site";
import { demoVideo } from "@/lib/demo-video.mjs";


function PriceTrace({ event, id }: { event: ListingEvent; id: string }) {
  const detection = Date.parse(event.t) / 1000;
  const windowSeconds = 2 * 3600;
  // Place each close at the end of its five-minute candle.
  const candles = event.candles
    .map(([open, , , , close]) => ({ time: open + 300, close }))
    .filter(({ time }) => Math.abs(time - detection) <= windowSeconds);
  const closes = candles.map(({ close }) => close);
  const min = Math.min(...closes);
  const range = Math.max(...closes) - min || 1;
  const points = candles.map(({ time, close }) => ({
    x: (time - detection + windowSeconds) / (2 * windowSeconds) * 580,
    y: 174 - (close - min) / range * 143,
  }));
  const line = points.map(({ x, y }) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  // The close nearest archive detection; marked once by a fading ring when the chart draws in.
  const key = points.reduce<{ x: number; y: number } | null>(
    (best, point) => (!best || Math.abs(point.x - 290) < Math.abs(best.x - 290) ? point : best),
    null
  );
  return (
    <svg className="price-trace" viewBox="0 0 580 202" role="img" aria-label="Sanctum five-minute candle closes from two hours before to two hours after archive detection">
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
      {line && <polygon className="trace-area" points={`${points[0].x},201 ${line} ${points.at(-1)?.x},201`} fill={`url(#${id})`} />}
      <line className="trace-detection" x1="290" x2="290" y1="0" y2="201" stroke="#c8a7ff" strokeWidth="2" />
      <polyline className="trace-price" points={line} clipPath={`url(#${id}-reveal)`} fill="none" stroke="#b288ff" strokeWidth="2.5" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
      {key && <circle className="trace-key" cx={key.x.toFixed(1)} cy={key.y.toFixed(1)} r="6" fill="none" stroke="#d9c2ff" strokeWidth="2" opacity="0" aria-hidden="true" />}
    </svg>
  );
}

export default function HomePage() {
  const events = getAllEvents();
  const stats = getStats(events);
  const exclusions = getExclusions();
  const featured = events.find((event) => event.slug === "sanc-upbit-2026-11-13");

  const baseline = featured ? describeBaselineCandle(featured) : null;
  const video = demoVideo(DEMO_VIDEO_URL);

  return (
    <main className="landing" id="main">
      <section className="landing-hero">
        <div className="hero-copy">
          <h1>Was it already<br /> priced in?</h1>
          <p>Compare Solana token prices before and after the archive first saw each Upbit listing notice.</p>
          <div className="hero-ctas">
            <Link href="/app" className="primary-link">Explore events <span aria-hidden="true">→</span></Link>
            <Link href="/methodology" className="secondary-link">Read the methodology</Link>
            {video && <a href="#demo" className="secondary-link">Watch the demo</a>}
          </div>
        </div>
        <div className="hero-market">
          <p className="sample-label">Sample medians · {stats.comparableCount} paired events</p>
          <div className="hero-metrics">
            <div><span>Median 1h before</span><strong>{formatSignedPercent(stats.medianPre1h)}</strong></div>
            <div><span>Median 1h after</span><strong>{formatSignedPercent(stats.medianPost1h)}</strong></div>
          </div>
          {featured && (
            <figure className="hero-example">
              <figcaption><strong>Example · Sanctum</strong>Five-minute prices. The center line marks when the archive first saw the notice.</figcaption>
              <PriceTrace event={featured} id="hero-fill" />
            </figure>
          )}
        </div>
      </section>
      <dl className="archive-strip" aria-label="Current dataset snapshot">
        <div><dt>Archived notices</dt><dd>{archiveSnapshot.notice_count}</dd></div>
        <div><dt>Eligible events</dt><dd>{stats.count}</dd></div>
        <div><dt>Paired events</dt><dd>{stats.comparableCount}</dd></div>
      </dl>
      <section className="landing-section" id="how-it-works">
        <h2>How it works</h2>
        <ol className="method-steps">
          <li><h3>Find the notice</h3><p>Use the time CryptoListing.ws detected each Upbit spot listing notice as the reference point.</p></li>
          <li><h3>Find the market</h3><p>Match the token to a Solana mint and rank CoinGecko’s three returned pools by pre-detection volume.</p></li>
          <li><h3>Measure both sides</h3><p>Compare completed five-minute candles and trace onchain buys around archive detection.</p></li>
        </ol>
        <p className="section-more"><Link href="/methodology">Full methodology, limits and exclusions <span aria-hidden="true">→</span></Link></p>
      </section>
      {featured && (
        <section className="landing-section featured-event">
          <div>
            <p className="section-label">Featured event</p>
            <h2>{featured.name}</h2>
            <dl className="featured-returns">
              <div><dt>1h before</dt><dd>{formatSignedPercent(featured.returns.pre_1h)}</dd></div>
              <div><dt>1h after</dt><dd>{formatSignedPercent(featured.returns.post_1h)}</dd></div>
            </dl>
            {baseline && <p>Baseline 5m candle closed at {baseline.closeUtc} ({baseline.ageText} before archive detection).</p>}
            <Link href={`/e/${featured.slug}`} className="primary-link">Open Sanctum event <span aria-hidden="true">→</span></Link>
          </div>
          <figure>
            <PriceTrace event={featured} id="featured-fill" />
            <figcaption>Five-minute USD candle closes · ±2h around archive detection</figcaption>
          </figure>
        </section>
      )}
      {video && (
        <section className="landing-section" id="demo">
          <h2>Product demo</h2>
          {video.embedUrl ? (
            <div className="demo-frame demo-frame-video">
              <iframe src={video.embedUrl} title="Priced In demo video" loading="lazy" allow="autoplay; encrypted-media; fullscreen; picture-in-picture" referrerPolicy="strict-origin-when-cross-origin" allowFullScreen />
            </div>
          ) : (
            <a className="demo-frame demo-frame-link" href={video.watchUrl} target="_blank" rel="noopener noreferrer">
              <span aria-hidden="true">▶</span>
              <p>Watch the demo on {video.provider} <span aria-hidden="true">↗</span></p>
            </a>
          )}
          {video.embedUrl && <p className="section-more"><a href={video.watchUrl} target="_blank" rel="noopener noreferrer">Open on {video.provider} <span aria-hidden="true">↗</span></a></p>}
        </section>
      )}
      <section className="landing-section" id="data">
        <div className="landing-section-head"><h2>Data</h2><CoinGeckoBadge /></div>
        <dl className="endpoint-list">
          {COINGECKO_ENDPOINTS.map(({ label, path, use }) => (
            <div key={path}><dt>{label}</dt><dd><p>{use}</p><code>{path}</code></dd></div>
          ))}
        </dl>
        <p className="section-more">Plus the CryptoListing.ws notice archive and Solana RPC checks. <Link href="/methodology#data-sources">All sources <span aria-hidden="true">→</span></Link></p>
      </section>
      <section className="landing-section faq" id="faq">
        <h2>Frequently asked questions</h2>
        <details><summary>What does Priced In measure?</summary><p>For each Upbit spot listing of a Solana token, how the token&apos;s main Solana DEX pool price moved in equal windows before and after the notice was detected, and how much onchain buying happened around that moment. It describes past timing. It does not predict anything.</p></details>
        <details><summary>Where does the data come from?</summary><p>Notice times come from the CryptoListing.ws archive. Token matching, pools, price candles and historical trades come from the CoinGecko API. Selected transactions are re-checked on Solana mainnet. Everything is computed once from a fixed snapshot; the site makes no live calls. See <Link href="/methodology#data-sources">data sources</Link>.</p></details>
        <details><summary>What does archive detection mean?</summary><p>T is the timestamp when CryptoListing.ws detected the Upbit spot listing notice in its archive. The exchange’s signed publish timestamp is unavailable.</p></details>
        <details><summary>How are the returns calculated?</summary><p>Returns use completed five-minute candles at each cutoff, up to 30 minutes stale at one-hour cutoffs and three hours at 24 hours. The baseline closes before the candle containing T. Each event shows the baseline age and exact candle close spans.</p></details>
        <details><summary>Which events are included in the medians?</summary><p>The paired comparison uses {stats.comparableCount} events with both one-hour windows. The median after archive detection across all {stats.post1hCount} events with that window is {formatSignedPercent(stats.medianPost1hAll)}.</p></details>
        <details><summary>Where can the sample miss activity?</summary><p>Token matching uses current CoinGecko coin and Upbit ticker state. Pool selection ranks only CoinGecko’s top three currently returned Solana pools, with a minimum of {formatUsd(exclusions.rules.min_pre24h_pool_volume_usd)} in pre-detection volume. Delisted markets and historical pools outside that shortlist can be missed.</p></details>
        <details><summary>Can a buy establish prior knowledge?</summary><p>Trading records show timing. Buys in the block second containing T cannot be ordered relative to archive detection. Buying before an announcement is not proof of prior knowledge.</p></details>
        <details><summary>How fresh is the data?</summary><p>The current snapshot covers {archiveSnapshot.notice_count} archived Upbit notices and was built on {archiveSnapshot.built_at.slice(0, 10)}. It is rebuilt manually; the <Link href="/methodology#status">status section</Link> lists the build time and changes.</p></details>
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
    </main>
  );
}
