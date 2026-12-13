import { PriceTrace } from "./components/PriceTrace";
import Link from "next/link";
import type { Metadata } from "next";
import { getAllEvents, getBenchmark, getExclusions, getNoticeCounts, getPrimaryEvents, getStats, type ListingEvent } from "@/lib/events";
import { Replication } from "./components/Replication";
import { formatSignedPercent, formatUsd, formatUtcTimestampWithSeconds } from "@/lib/format";
import { CasePicker } from "./components/CasePicker";
import { getEventCardPath, describeBaselineCandle, buildXIntentUrl, resolveSiteOrigin } from "@/lib/share.mjs";
import { buildHeadline } from "@/lib/headline.mjs";
import { computeExactHourSensitivity } from "@/lib/sensitivity.mjs";
import { computeControls } from "@/lib/controls.mjs";
import { FeedbackForm } from "./components/FeedbackForm";
import { SubscribeForm } from "./components/SubscribeForm";
import { DatasetStatusStrip, getDatasetStatus, scheduleTime } from "./components/DatasetStatus";
import { SETTLE_SECONDS } from "@/lib/live.mjs";
import { COINGECKO_ENDPOINTS, DEMO_VIDEO_URL } from "@/lib/site";
import { Contours, DataWeave, ExactBeads, NoticeField, PathGlyph, ReturnArcs, TideBand, WindowEcho } from "./components/Art";

// The home page's X card is the dataset headline card; event pages keep their own cards.
export const metadata: Metadata = {
  twitter: {
    card: "summary_large_image",
    title: "Priced In — Upbit Solana Listing Moves",
    description: "Compare Solana DEX returns at one-hour cutoffs around Upbit listing detection and buys in the preceding hour and detection minute.",
    images: [{ url: "/summary-card.png", width: 1200, height: 675, alt: "Priced In headline card: how many Upbit listings moved more after archive detection than before, with median returns at one-hour cutoffs" }],
  },
};

function ExampleClose({ event, cutoff }: { event?: ListingEvent; cutoff: "pre_1h" | "at_t" | "post_1h" }) {
  if (!event) return null;
  const candle = event.candles.find(([open]) => open === event.returns.candle_used?.[cutoff]);
  if (!candle) return null;
  const closeTime = new Date((candle[0] + 300) * 1000).toISOString();
  return (
    <Link className="example-close" href={`/e/${event.slug}`}>
      {event.symbol} · <time dateTime={closeTime}>{closeTime.slice(11, 16)} UTC</time> · ${candle[4].toPrecision(5)}
    </Link>
  );
}

export default function HomePage() {
  // The hero, headline and share cards stay on the primary (Upbit) study; other exchanges are shown as a replication.
  const events = getPrimaryEvents();
  const allEvents = getAllEvents();
  const stats = getStats(events);
  const allStats = getStats(allEvents);
  const noticeCounts = getNoticeCounts();
  const noticeTotal = Object.values(noticeCounts).reduce((a, b) => a + b, 0);
  const exchangeNames = Object.keys(noticeCounts);
  const exclusions = getExclusions();
  const featured = events.find((event) => event.slug === "sanc-upbit-2026-11-13");

  const arcium = events.find(event => event.symbol === "ARX");
  const cases = ["BLEND", "SANC", "USELESS", "PRL"].map(symbol => events.find(event => event.symbol === symbol))
    .filter((event): event is ListingEvent => !!event);
  const examples = [arcium, featured, events.find((event) => event.symbol === "USELESS")]
    .filter((event): event is ListingEvent => !!event)
    .map((event) => ({
      name: event.name,
      symbol: event.symbol,
      slug: event.slug,
      before: formatSignedPercent(event.returns.pre_1h),
      after: formatSignedPercent(event.returns.post_1h),
      time: formatUtcTimestampWithSeconds(event.t),
      plot: <PriceTrace event={event} />,
    }));
  const baseline = featured ? describeBaselineCandle(featured) : null;
  const dataset = getDatasetStatus();
  const headline = buildHeadline(events);
  const sensitivity = computeExactHourSensitivity(events).strict;
  const controls = computeControls(events);
  const exactMedian = sensitivity.pairs ? `Exact 60-minute median after (${sensitivity.pairs} pairs) ${sensitivity.postText}.` : "";
  const summaryShareUrl = buildXIntentUrl([headline.shareText, exactMedian].filter(Boolean).join(" "), `${resolveSiteOrigin()}/`);

  return (
    <main className="landing" id="main">
      <section className="landing-hero">
        <div className="hero-copy">
          <span className="study-kicker">Solana <i /> Upbit listing study</span>
          <h1>Was it already<br /> <em>priced in?</em></h1>
          {headline.pairs > 0 && (
            <p className="hero-finding">
              In <strong>{headline.after} of {headline.pairs}</strong> listings, the Solana DEX price moved more <em>after</em> the archive detected the Upbit notice than before.
            </p>
          )}
          <dl className="hero-metrics" aria-label={`Medians across ${stats.comparableCount} paired events`}>
            <div><dt>Median 1h before</dt><dd>{formatSignedPercent(stats.medianPre1h)}</dd></div>
            <div><dt>Median 1h after</dt><dd>{formatSignedPercent(stats.medianPost1h)}</dd></div>
          </dl>
          {sensitivity.pairs > 0 && (
            <p className="hero-exact">
              Exact 60m median after <strong>{sensitivity.postText}</strong> · {sensitivity.pairs} pairs
            </p>
          )}
          {controls.rows.length > 0 && (
            <p className="hero-controls">
              In <strong>{controls.absolute.above90} of {controls.rows.length}</strong> events, the hour after detection moved more, by size, than at least 90% of <Link href="/methodology#controls">that pool&apos;s own earlier hourly moves</Link>. A small sample, not proof of cause.
            </p>
          )}
          <div className="hero-ctas">
            <Link href="/app" className="primary-link">Explore {allStats.count} events <span aria-hidden="true">→</span></Link>
            <Link href="/methodology" className="secondary-link">Methodology <span aria-hidden="true">↗</span></Link>
          </div>
        </div>
        <CasePicker cases={examples} />
      </section>
      {sensitivity.pairs > 0 && (
        <div className="sensitivity">
          <span className="section-label">Exact 60-minute check</span>
          <ExactBeads after={sensitivity.after} pairs={sensitivity.pairs} dropped={sensitivity.droppedFromHeadline.length} />
          <span>Across the {stats.comparableCount} paired Upbit events: <strong>{sensitivity.after} of {sensitivity.pairs}</strong> with exact candles moved more after detection · <strong>{sensitivity.flipped.length}</strong> flips
            {sensitivity.droppedFromHeadline.length > 0 ? ` · ${sensitivity.droppedFromHeadline.length} of ${stats.comparableCount} lack exact candles` : ""}
          </span>
          <Link href="/methodology#sensitivity">How we checked <span aria-hidden="true">→</span></Link>
        </div>
      )}
      <Replication events={allEvents} benchmark={getBenchmark()} />
      <TideBand events={events} />
      <section className="case-files" aria-label="Selected event files">
        <div className="landing-section-head">
          <h2>Event files</h2>
          <Link href="/app">All {allStats.count} events →</Link>
        </div>
        <div className="files">
          {cases.map(event => (
            <Link href={`/e/${event.slug}`} key={event.slug}>
              <span className="file-title">{event.symbol}<span aria-hidden="true">↗</span></span>
              <time dateTime={event.t}>{event.t.slice(0, 10)}</time>
              <PriceTrace event={event} mini />
              <span className="file-value">1h after <b>{formatSignedPercent(event.returns.post_1h)}</b></span>
            </Link>
          ))}
        </div>
      </section>
      <NoticeField notices={noticeTotal} eligible={allStats.count} paired={allStats.comparableCount} />
      <dl className="archive-strip" aria-label="Current dataset snapshot">
        <div><dt>Archived notices</dt><dd>{noticeTotal}</dd></div>
        <div><dt>Eligible events</dt><dd>{allStats.count}</dd></div>
        <div><dt>Paired events</dt><dd>{allStats.comparableCount}</dd></div>
        {exchangeNames.length > 1 && <div><dt>Exchanges</dt><dd>{exchangeNames.length}</dd></div>}
      </dl>
      <DatasetStatusStrip />
      <section className="landing-section" id="how-it-works">
        <p className="section-label">Measurement window</p>
        <h2>How it works</h2>
        <WindowEcho event={arcium} />
        <p>Match each token to a Solana mint. Rank CoinGecko’s three returned pools by pre-detection volume. Use the latest completed five-minute candle at each cutoff.</p>
        <ol className="method-steps">
          <li>
            <span>T − 60 min</span>
            <h3>Before detection</h3>
            <p>Read the starting price one hour before detection. Count buys in the hour leading up to T.</p>
            <ExampleClose event={arcium} cutoff="pre_1h" />
          </li>
          <li>
            <span>T</span>
            <h3>Archive detection</h3>
            <p>CryptoListing.ws detects the Upbit spot listing notice. The last completed candle is the baseline for both returns.</p>
            <ExampleClose event={arcium} cutoff="at_t" />
          </li>
          <li>
            <span>T + 60 min</span>
            <h3>After detection</h3>
            <p>Compare the two returns by magnitude. Candle spans can vary. Buys in the first 60 seconds from detection are counted separately.</p>
            <ExampleClose event={arcium} cutoff="post_1h" />
          </li>
        </ol>
        <p className="section-more"><Link href="/methodology">Full methodology, limits and exclusions <span aria-hidden="true">→</span></Link></p>
      </section>
      {featured && (
        <section className="landing-section featured-event">
          <div>
            <p className="section-label">Share the evidence</p>
            <h2>{featured.name}</h2>
            <p>Download the chart with the detection time, returns, actual candle spans and detection-minute buys.</p>
            <ReturnArcs pre={featured.returns.pre_1h} post={featured.returns.post_1h} />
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
              <img width="1200" height="630" src={getEventCardPath(featured.slug)} alt="Sanctum event card with price chart and before and after returns" fetchPriority="low" />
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
        <div className="landing-section-head"><h2>Study data</h2><a className="primary-link" href="/events.csv" download>Download {allStats.count} events · CSV ↓</a></div>
        <p>Each row includes the mint, pool, detection time, returns, buys, baseline close, actual candle spans, paired eligibility, the archived notice link, SOL&apos;s move over the same candles and each hour&apos;s rank among the pool&apos;s own hours. Empty cells mean missing data.</p>
        <figure className="weave-figure">
          <DataWeave events={allEvents} />
          <figcaption>Every event is a row and every returns or trades field a cell. Hollow cells are the empty cells in the CSV.</figcaption>
        </figure>
        <div className="summary-share">
          <a href="/summary-card.png" aria-label="Open the dataset headline card">
            <img width="1200" height="675" src="/summary-card.png" alt={`Priced In headline card: ${headline.claim} Median ${headline.preText} at the 1h cutoff before and ${headline.postText} at the 1h cutoff after. ${exactMedian}`} fetchPriority="low" />
          </a>
          <div>
            <p className="section-label">Share the headline</p>
            <p>{headline.claim} The card is regenerated from the same data as this page.</p>
            <div className="hero-ctas">
              <a className="primary-link" href={summaryShareUrl} target="_blank" rel="noopener noreferrer">Share on X <span aria-hidden="true">↗</span></a>
              <a className="secondary-link" href="/summary-card.png" download="priced-in-headline.png">Download card ↓</a>
            </div>
          </div>
        </div>
        <dl className="endpoint-list">
          {COINGECKO_ENDPOINTS.map(({ label, path, use }) => (
            <div key={path}><dt><PathGlyph path={path} />{label}</dt><dd><p>{use}</p><code>{path}</code></dd></div>
          ))}
        </dl>
        <p className="section-more">Plus the CryptoListing.ws notice archive and Solana RPC checks. <Link href="/methodology#data-sources">All sources <span aria-hidden="true">→</span></Link></p>
      </section>
      <section className="landing-section faq" id="faq">
        <Contours events={events} lines={4} className="faq-contours" />
        <h2>Frequently asked questions</h2>
        <details><summary>What does Priced In measure?</summary><p>We compare Solana DEX returns at one-hour cutoffs before and after the archive detected each Upbit listing notice. We separately total buys across the token’s Solana pools in the preceding hour and in the first 60 seconds from detection.</p></details>
        <details><summary>Where does the data come from?</summary><p>Notice times come from the CryptoListing.ws archive. Token matching, pools, price candles and historical trades come from the CoinGecko API. Selected transactions are re-checked on Solana mainnet. Each event is computed once at build time and committed with the site; pages make no live calls. See <Link href="/methodology#data-sources">data sources</Link>.</p></details>
        <details><summary>What does archive detection mean?</summary><p>T is the timestamp when CryptoListing.ws detected the Upbit spot listing notice in its archive. The exchange’s signed publish timestamp is unavailable.</p></details>
        <details><summary>How are the returns calculated?</summary><p>We use the latest completed five-minute candle at each cutoff and at detection (T). Closes can be up to 30 minutes old at the one-hour cutoffs and three hours old at the 24-hour cutoff. Actual spans can differ. Each event shows the baseline age and exact close times.</p></details>
        <details><summary>Which events are included in the medians?</summary><p>The headline uses the {stats.comparableCount} Upbit events with returns at both one-hour cutoffs. Across all {stats.post1hCount} events with a return after detection, the median was {formatSignedPercent(stats.medianPost1hAll)}.</p></details>
        <details><summary>Where can the sample miss activity?</summary><p>Token matching uses current CoinGecko coin and Upbit ticker state. Pool selection ranks only CoinGecko’s top three currently returned Solana pools, with a minimum of {formatUsd(exclusions.rules.min_pre24h_pool_volume_usd)} in pre-detection volume. Delisted markets and historical pools outside that shortlist can be missed.</p></details>
        <details><summary>Can a buy establish prior knowledge?</summary><p>Trading records show timing. Buys in the block second containing T cannot be ordered relative to archive detection. Buying before an announcement is not proof of prior knowledge.</p></details>
        <details><summary>How fresh is the data?</summary><p>The data covers {noticeTotal} archived spot listing notices ({Object.entries(noticeCounts).map(([name, n]) => `${n} ${name}`).join(", ")}) and was last rebuilt {dataset.builtAtText} ({dataset.daily ? `scheduled rebuild, daily at ${scheduleTime}` : dataset.automated ? "manual GitHub Actions build" : "manual build"}). {dataset.daily ? `Scheduled runs check new listings for market data once they are at least ${SETTLE_SECONDS / 3600} hours old.` : `No scheduled rebuild has been recorded in this snapshot yet; once enabled, the rebuild workflow checks new listings for market data once they are at least ${SETTLE_SECONDS / 3600} hours old.`} The <Link href="/methodology#status">status section</Link> lists the build source, pending notices and changes.</p></details>
        <details><summary>Is this financial advice?</summary><p>No. Priced In is a research tool about the timing of past moves in a small sample. It is not a trading signal, and nothing here is a recommendation to buy or sell anything.</p></details>
        <details><summary>Why Upbit first, and why Solana?</summary><p>Upbit notices are a clear, timestamped event, and Solana DEX trades are public and fine-grained enough to measure around them. Upbit is the primary study behind the headline. {exchangeNames.length > 1 ? `${exchangeNames.filter((n) => n !== "Upbit").join(" and ")} notices are screened with the same rules and shown separately, as a check on whether the pattern holds on another exchange.` : "Other exchanges and chains are not covered yet."}</p></details>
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
