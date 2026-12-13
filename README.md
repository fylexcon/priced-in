# Priced In

**Was it already priced in?** Priced In compares Solana DEX returns at one-hour cutoffs before and after CryptoListing.ws detected each Upbit spot listing notice. We use the latest completed five-minute candles and show the baseline age and actual span of each return. We count buys across Solana pools for each mint separately in the preceding hour and in the detection minute.

Built for the Long Tail hackathon (CoinGecko × Superteam), track: **Analytics, Data & Media**. Built from Dec 10, 2026.

Website: [pricedin-app.vercel.app](https://pricedin-app.vercel.app) · **Powered by [CoinGecko API](https://www.coingecko.com/en/api)**

The figures and demo below describe the first release on 10 December 2026. The site reports the latest committed results.

| Landing | App |
|---|---|
| [![Priced In landing page with the paired medians](docs/images/landing.png)](https://pricedin-app.vercel.app) | [![Listing events table, newest first](docs/images/app.png)](https://pricedin-app.vercel.app/app) |
| Medians at one-hour cutoffs of +0.17% before and +24.60% after | 15 eligible Upbit listings, newest first |

<p align="center"><a href="https://pricedin-app.vercel.app"><img src="docs/images/landing-phone.png" alt="Priced In landing page at phone width" width="300"></a><br><sub>Landing page at phone width</sub></p>

[Research on centralized exchanges](research/priced-in-report.md#1-is-the-problem-real) finds that prices can move before trading starts. For tokens already trading on Solana DEXs, we can also see how much they moved before the listing notice reached the archive.

Priced In screened **109** archived Upbit notices and kept **15** tokens with a qualifying Solana pool. Across the **14** events with returns at both one-hour cutoffs, **12 of 14** moved more after archive detection than before (medians **+0.17%** before and **+24.60%** after; only **2 of 14**, USELESS and PRL, had a larger absolute move before detection). Restricting to exact 60-minute windows with no stale fallback candles keeps **10 of 12** moving more after (**0 events flip**). Buys in the detection minute totaled **$3,925,497** across all 15 tokens. The [methodology](https://pricedin-app.vercel.app/methodology), [snapshot](data/snapshot.json), [events](data/events), [exclusions](data/exclusions.json) and [pipeline](scripts/build-events.mjs) document each decision.

## Try it

| | |
|---|---|
| **Website** | https://pricedin-app.vercel.app |
| **App** | https://pricedin-app.vercel.app/app: the 15 listing events with sortable returns and buys, a paired-returns chart and the 94 excluded notices |
| **Sanctum event** | [/e/sanc-upbit-2026-11-13](https://pricedin-app.vercel.app/e/sanc-upbit-2026-11-13): 5-minute candles, window returns, detection-minute buys and Solana checks |
| **Share card** | [/e/sanc-upbit-2026-11-13/opengraph-image](https://pricedin-app.vercel.app/e/sanc-upbit-2026-11-13/opengraph-image): every event has a 1200×630 PNG for X and link previews |
| **Methodology** | https://pricedin-app.vercel.app/methodology: reference time, pool selection, returns, limits, data sources and changelog |
| **Repo** | https://github.com/fylexcon/priced-in |

### How the demo works

1. The **landing page** shows the paired medians at the one-hour cutoffs. BMT lacks a qualifying candle at the earlier cutoff. Including BMT brings the median after detection to **+15.14%** across all 15 events.
2. Open **/app** and sort by **1h After**. Sanctum (SANC) leads at **+146.67%**, then Fluent (BLEND) at **+136.37%**. USELESS is the odd one out: **+12.66%** before and **-8.46%** after.
3. Open the **Sanctum** event. Upbit's notice was detected at **2026-11-13 02:25:01 UTC** (`T`). The baseline 5-minute candle closed **10m 01s** before `T`.
4. The **price chart** marks `T` with an amber line on the CLOUD/USDC Meteora pool's five-minute candles. SANC moved **-0.47%** from 01:20 to 02:15 UTC (55 minutes) and **+146.67%** from 02:15 to 03:25 UTC (70 minutes). The [CSV](https://pricedin-app.vercel.app/events.csv) gives the baseline close, both spans, paired eligibility and the archived notice link for every event.
5. Under the chart, the **onchain buys**: **$193** of buys in the hour before, then **$242,283** across **361 buys** in the detection minute, of which **$76,064** fell in the detection block second and can't be ordered against `T`. The first observed buy after `T` came at **+1s** and links to **Solscan**. All **4/4** key transactions were re-checked on Solana.
6. The **share card** puts both returns, the baseline candle age, the pool and `T` on one 1200×630 PNG. **Download PNG** or **Share on X**.

### Exact 60-minute sensitivity check

Because the default one-hour cutoffs allow completed five-minute candles up to 30 minutes old, quiet pools can have unequal spans (for example, SANC compares 55 minutes before with 70 minutes after). Recomputing directly from the committed five-minute candles in [`data/events/`](data/events) using [`exactHourReturns` and `baselineSymmetricHourReturns`](lib/returns.mjs) (aggregated in [`lib/sensitivity.mjs`](lib/sensitivity.mjs)):

| Window rule | Paired events | Moved more after | Moved more before | Median before | Median after | Events flipped |
|---|---:|---:|---|---:|---:|---|
| Default 1h cutoffs (up to 30m stale) | 14 | 12 of 14 | 2 (USELESS, PRL) | +0.17% | +24.60% | — |
| Exact 60m around `T` (no stale candles) | 12 | 10 of 12 | 2 (USELESS, PRL) | +0.54% | +15.03% | 0 (none) |
| Exact ±60m from baseline close | 13 | 11 of 13 | 2 (USELESS, PRL) | +0.24% | +15.14% | 0 (none) |

- **Events that flip:** **0** under either exact 60-minute rule.
- **Strict exact 60m around `T` (10 of 12):** requires the immediate completed 5-minute candle at the 5-minute boundary at or before `T`, `T-1h` and `T+1h` (zero stale fallback candles). **SANC** (default 55m/70m) and **MPLX** (default 65m/60m) drop out because a cutoff fell on a 5-minute gap; **BMT** was already unpaired.
- **Baseline-centered exact ±60m (11 of 13):** keeps each event's baseline close and requires exact candles 60m before and 60m after it. **SANC** recomputes on exact 60m spans (`01:15 → 02:15 → 03:15 UTC`) to **-0.04%** before and **+139.29%** after (still overwhelmingly more after); only **MPLX** lacks an exact 60m-before candle.

### Is this just normal volatility?

For each listing, [the control calculation](lib/controls.mjs) steps back from `T−2h` in non-overlapping hours, using the same five-minute closes and 30-minute age limit as the headline. All 15 pools had a return after detection and at least 10 usable controls (12–24 each, 330 total). BMT qualifies here because the comparison needs no return at `T−1h`. The median absolute move was **0.63%** across control hours and **15.14%** after detection. By size, **15 of 15** moves exceeded their pool’s nearest-rank 90th percentile and **14 of 15** exceeded its 95th. For signed returns the counts were **14 of 15** and **13 of 15**. The [per-pool ranks](https://pricedin-app.vercel.app/methodology#controls) describe a small sample with short histories that may include other news. They cannot establish causation.

## Events CSV

[Download events.csv](https://pricedin-app.vercel.app/events.csv) for one row per eligible listing. Blank cells mean unavailable data. Return values are percentages, so 3.27 means 3.27%.

| Column | Meaning |
|---|---|
| `symbol` | Listing ticker |
| `exchange` | Exchange whose notice defines T (Upbit is the primary study, Bithumb the replication) |
| `detected_utc` | Archive detection time T in UTC |
| `solana_mint` | SPL token mint address |
| `pool` | Solana pool address used for prices |
| `pre_1h_pct` | Return from the one-hour-before cutoff to the baseline |
| `post_1h_pct` | Return from the baseline to the one-hour-after cutoff |
| `post_6h_pct` | Return from the baseline to the six-hour-after cutoff |
| `pre_hour_buys_usd` | Cross-pool buys in USD during the preceding hour, [T-1h, T) |
| `detection_minute_buys_usd` | Cross-pool buys in USD during the detection minute, [T, T+60s) |
| `event_url` | Event page URL |
| `baseline_close_utc` | UTC close time of the latest qualifying five-minute candle at or before T |
| `before_span_minutes` | Minutes between the actual closes used for the pre-detection return |
| `after_span_minutes` | Minutes between the actual closes used for the one-hour post-detection return |
| `paired_eligible` | yes if both one-hour cutoff returns are available, otherwise no |
| `source` | Archived notice URL used to establish T |
| `sol_pre_1h_pct` | SOL's USD return over the same pre-detection candles, from a SOL/USDC pool (blank if no SOL candles) |
| `sol_post_1h_pct` | SOL's USD return over the same post-detection candles |
| `own_hours` | Number of the pool's own earlier hourly moves used as controls |
| `before_rank_own_hours_pct` | Share of those hours smaller, by size, than the hour before T |
| `after_rank_own_hours_pct` | Share of those hours smaller, by size, than the hour after T |
| `minutes_after_other_exchange` | Minutes since the other exchange's notice for the same mint, blank for a first notice |

## Building in public

- **Real data, not a mockup.** The committed snapshot covers **109** archived notices, **15** included events with their 5-minute candles and buys, and **94** exclusions with reasons ([`data/`](data)). The pipeline re-read **59** key transactions on Solana mainnet, and all 59 succeeded on the stated side of `T`.
- **82 tests** cover return math, pipeline guards, notice parsing, the incremental rebuild, share cards and form endpoints (`npm test`). The **9 production checks** verify the CSV, the dashboard HTML, every event page and every share card (`npm run test:links`).
- **Build history** is available in the [commits](https://github.com/fylexcon/priced-in/commits/main), [merged pull requests](https://github.com/fylexcon/priced-in/pulls?q=is%3Apr+is%3Amerged) and [research notes](research).

## Architecture

```mermaid
flowchart TB
  subgraph Browser
    LAND["Landing page /"]
    APP["Events /app"]
    EVENT["Event page /e/:slug"]
    METH["Methodology /methodology"]
  end

  subgraph Vercel["Vercel (Next.js 16)"]
    PAGES["Static pages<br/>built from the snapshot"]
    OG["Share cards<br/>/e/:slug/opengraph-image"]
    FORMS["Routes /api/feedback · /api/subscribe"]
    SNAP[("Committed snapshot<br/>data/events · exclusions · snapshot.json")]
  end

  subgraph Jobs["Offline pipeline (build time)"]
    NOTICES["fetch-notices.mjs"]
    BUILD["build-events.mjs"]
    CACHE[("data/cache<br/>raw responses")]
  end

  subgraph Data["Data sources (CoinGecko API)"]
    LIST["coins/list · search"]
    TICK["coins/:id/tickers?exchange_ids=upbit · coins/:id"]
    POOLS["onchain tokens/:mint/pools"]
    OHLCV["onchain pools/:pool/ohlcv/hour · minute"]
    TRADES["onchain tokens/:mint/trades/range"]
  end

  subgraph Solana["Solana mainnet"]
    RPC["JSON-RPC getTransaction"]
    SCAN["Solscan links"]
  end

  ARCHIVE["CryptoListing.ws<br/>Upbit notice archive"]
  RESEND["Resend<br/>feedback and sign-ups"]
  REDIS[("Upstash Redis<br/>form limits")]

  LAND --> APP --> EVENT
  LAND --> METH
  APP --> PAGES
  EVENT --> PAGES
  METH --> PAGES
  EVENT -- "share" --> OG
  PAGES --> SNAP
  OG --> SNAP
  EVENT --> SCAN
  LAND -- "feedback, sign-up" --> FORMS
  FORMS --> REDIS
  FORMS --> RESEND
  NOTICES --> ARCHIVE
  NOTICES --> BUILD
  BUILD --> CACHE
  CACHE --> LIST
  CACHE --> TICK
  CACHE --> POOLS
  CACHE --> OHLCV
  CACHE --> TRADES
  BUILD -- "key transactions" --> RPC
  BUILD -- "events, exclusions" --> SNAP
```

- **Why committed data, rebuilt incrementally** — every page and share card uses committed JSON, so the site makes **0** CoinGecko or Solana calls at visit time. Each snapshot records its rebuild time and whether it came from a manual build or a scheduled rebuild in [`data/snapshot.json`](data/snapshot.json). The site shows which kind built the current snapshot; [a GitHub Actions workflow](.github/workflows/rebuild-data.yml) is configured for 06:17 UTC daily to run `npm run update` and commit `data/` after tests and a successful build once its API key secret is added, and the site will not claim scheduled daily updates until a scheduled rebuild is recorded. Published events and exclusions keep their original order. New listings are eligible for market checks at least 12 hours after detection. A missing Solana mint or Upbit market stays pending until a match appears or a successful check at least 72 hours after detection finds none.
- **Why archive detection time** — Upbit publishes no signed timestamp that we can read. We keep the CryptoListing.ws detection timestamp to the microsecond and use the start of that second for `T`. The baseline candle never includes the candle that contains `T`.
- **Why the Upbit market check:** many Upbit tickers share a symbol with unrelated Solana tokens. A match counts only when CoinGecko shows that same coin trading on Upbit, which dropped **20** look-alike notices.
- **Why buys are netted per transaction:** pool legs of one transaction are combined, and a transaction counts as a buy only if the sender ends up with more of the token, so routing and round trips don't inflate the numbers.

## How Solana is used

Each eligible Upbit listing maps to an SPL token mint. We measure prices in a real Solana DEX pool for that mint and count buys across its Solana pools. We net each transaction’s swaps so routing through multiple pools does not multiply the buy count.

The pipeline re-checked **59 key buy transactions** on Solana mainnet with `getTransaction` at `finalized` commitment. All 59 succeeded and their block times matched the reported side of archive detection. Event pages link the signatures to Solscan, including [Sanctum’s first observed buy after detection](https://solscan.io/tx/zjGFDE4JQGRFvaNo2VNTfcim4gthdCqeXxEbpbyMeWNwXpDUVgBqPavR8N5YdQnLp4rsjuUZpihy8WvJfBsDDEj).

## How CoinGecko API is used

CoinGecko is the whole market data layer: it links the Upbit listing to a Solana mint, picks the pool, and supplies the candles and trades.

| Endpoint | Use |
|---|---|
| `GET /coins/list?include_platform=true` | Map each Upbit ticker to coins that have a Solana mint (one call per run) |
| `GET /search` | Rank same-symbol candidates when a ticker is ambiguous |
| `GET /coins/{id}/tickers?exchange_ids=upbit` | Keep a match only if that coin actually trades on Upbit |
| `GET /coins/{id}` | Exclude stablecoins and record the token's native chain ("bridged" label) |
| `GET /onchain/networks/solana/tokens/{mint}/pools` | Candidate Solana DEX pools for the mint |
| `GET /onchain/networks/solana/pools/{pool}/ohlcv/hour` | Rank the top 3 pools by completed hourly USD volume in the 24h before `T` (at least $1,000) |
| `GET /onchain/networks/solana/pools/{pool}/ohlcv/minute?aggregate=5` | 5-minute candles for the price chart and the 24h-before, 1h-before, 1h-after and 6h-after returns |
| `GET /onchain/networks/solana/tokens/{mint}/trades/range` | Trades across all of the mint's Solana pools for `[T-1h, T)` and `[T, T+60s)`, paged 300 at a time |

**Call budget** — the live site costs **0** calls a month, because it only serves the snapshot. The 15 included events needed at least **255** calls in one build (**150** trade pages, **45** hourly candle calls, **15** each for coin details, Upbit tickers, pools and 5-minute candles), plus coin matching for the other 94 notices. Full rebuilds cache raw responses in `data/cache/`. Incremental checks bypass that cache so retries can find newly indexed markets.

## Repo map

| Folder | What |
|---|---|
| [`app/`](app) | Next.js App Router: landing page, `/app` events table, `/e/[slug]` event pages and share cards, `/methodology`, components and fonts |
| [`app/api/`](app/api) | Route handlers: `feedback` and `subscribe` |
| [`lib/`](lib) | Pure logic and its tests: return math, pipeline guards, notice parsing, share cards, forms and rate limits |
| [`data/`](data) | The committed snapshot: notices, 15 event files, exclusions and the manifest |
| [`scripts/`](scripts) | `fetch-notices.mjs` (Upbit notice archive) and `build-events.mjs` (CoinGecko and Solana pipeline) |
| [`tests/`](tests) | Link crawl of the production build |
| [`research/`](research) | Idea research, kill tests, feasibility run, build plan and the [project summary](research/submission.md) |
| [`docs/images/`](docs/images) | README screenshots from the live site |

## Run it locally

Requirements: Node.js 24 and npm.

```bash
git clone https://github.com/fylexcon/priced-in.git
cd priced-in
npm ci
npm test
npm run build
npm start                    # http://localhost:3000
```

No keys are needed: the pages, charts and share cards all build from the committed snapshot. Use `npm run dev` while developing. After `npm run build`, `npm run test:links` crawls every page and card, and `npm run check` runs everything.

To rebuild the data, copy `.env.example` to `.env`, set `COINGECKO_API_KEY` (the historical onchain endpoints need an Analyst key or higher) and optionally `SOLANA_RPC_URL`, then:

```bash
npm run update               # incremental path: new notices only; published events and exclusions are kept as they are
npm run notices              # full refetch of the CryptoListing.ws archive
npm run data                 # full rebuild of events, exclusions and snapshot (add -- --only=SANC,CARDS for a partial run)
```

The scheduled rebuild workflow ([`.github/workflows/rebuild-data.yml`](.github/workflows/rebuild-data.yml), configured for 06:17 UTC daily) has not run on a schedule yet and needs the repository secret `COINGECKO_API_KEY` (and optionally `SOLANA_RPC_URL`) once enabled. With no new notice ready it makes no CoinGecko calls.

An incremental update stops before publication if an archive fetch fails, a new page is unreadable or the CoinGecko coin list fails. A missing key or a failed per-notice request leaves the affected listing pending. A partial `npm run data` or a full rebuild with a CoinGecko request failure leaves the manifest and exclusions untouched. The feedback and "Get updates" forms need the Resend variables in [`.env.example`](.env.example) and show "opens soon" until they're set. All variables are server-only.

## Limits

- **Small sample.** 15 eligible events, 14 with returns at both one-hour cutoffs. The medians describe only this sample.
- **Archive time, not publish time.** `T` is when CryptoListing.ws detected the notice. Upbit may have published slightly earlier, so "before `T`" can include a short time after publication.
- **Survivorship.** Matching uses today's CoinGecko coin and Upbit ticker data, and only the top 3 pools CoinGecko returns today. Delisted markets and older pools can be missed.
- **Candle resolution.** 5-minute candles hide moves inside a candle, the candle containing `T` mixes both sides, and a price can be up to 30 minutes stale at a 1h cutoff (3 hours at 24h). Missing returns show as `n/a`.
- **One-second timestamps.** Buy intervals use the start of the detection second for `T`. The detection minute includes that second. We show its buys separately because their order relative to detection is unknown.
- **Solana DEXs only.** Centralized exchanges and other chains aren't measured.
- **Not proof of anything.** A buy before an announcement is not proof of prior knowledge, and this is not financial advice.

## Built with

- **[CoinGecko API](https://www.coingecko.com/en/api)**: coin and Upbit market matching, Solana pools, hourly and 5-minute OHLCV, and the historical trade feed ([`scripts/build-events.mjs`](scripts/build-events.mjs)).
- **[Solana](https://solana.com)**: JSON-RPC `getTransaction` (finalized) re-checks key transactions at build time, linked to [Solscan](https://solscan.io).
- **[CryptoListing.ws](https://cryptolisting.ws)**: the Upbit spot listing notice archive and its detection times ([`lib/notices.mjs`](lib/notices.mjs)).
- **[Next.js](https://nextjs.org)**: App Router static pages, Route Handlers and `next/og` share cards.
- **[TradingView Lightweight Charts](https://www.tradingview.com/lightweight-charts/)**: the 5-minute candle chart on each event page.
- **[Vercel](https://vercel.com)**: hosting for the site and the form routes.
- **[Resend](https://resend.com)**: feedback email and "Get updates" sign-ups ([`lib/feedback.mjs`](lib/feedback.mjs)).
- **[Upstash](https://upstash.com)**: optional Redis for shared rate limits on the forms ([`lib/form-rate-limit.mjs`](lib/form-rate-limit.mjs)).

## Team

- **Selim** ([@fylexcon](https://github.com/fylexcon)): research, data pipeline, app and site

## License

MIT. See [LICENSE](LICENSE).
