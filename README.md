# Priced In

**Was it already priced in?** Priced In lines up each Upbit spot listing notice for a Solana token with that token's Solana DEX candles and onchain buys, and compares equal one-hour windows before and after the moment the notice was detected. Sort the listings, open an event, check the trades on Solana, and share a card of the result.

Built for the Long Tail hackathon (CoinGecko × Superteam), track: **Analytics, Data & Media**. Built from Dec 10, 2026.

Website: [pricedin-app.vercel.app](https://pricedin-app.vercel.app) · **Powered by [CoinGecko API](https://www.coingecko.com/en/api)**

| Landing | App | Event page |
|---|---|---|
| [![Priced In landing page with the paired medians](docs/images/landing.png)](https://pricedin-app.vercel.app) | [![Listing events table sorted by 1h After](docs/images/app.png)](https://pricedin-app.vercel.app/app) | [![Sanctum event page with the archive detection line](docs/images/event.png)](https://pricedin-app.vercel.app/e/sanc-upbit-2026-11-13) |
| Median 1h move: +0.17% before, +24.60% after | 15 eligible Upbit listings, sorted by 1h After | Sanctum: -0.47% before, +146.67% after |

**Why it matters:** exchange listings move prices, and research on centralized exchanges finds that much of the move comes before the listing even starts ([evidence](research/priced-in-report.md#1-is-the-problem-real)). A Solana token already trades on Solana DEXs when Upbit announces it, so that move is visible onchain, minute by minute. Priced In screened **109** archived Upbit spot listing notices and kept a **15-token** sample with a liquid Solana pool. On the **14** events with both one-hour windows, the median move was **+0.17%** in the hour before archive detection and **+24.60%** in the hour after, and only **2 of 14** moved more before than after. In the detection minute alone, these 15 tokens saw **$3,925,497** of onchain buys. Every exclusion has a recorded reason. Details on the [methodology page](https://pricedin-app.vercel.app/methodology) ([snapshot](data/snapshot.json), [events](data/events), [exclusions](data/exclusions.json), [pipeline](scripts/build-events.mjs)).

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

1. The **landing page** shows the headline result: on the 14 paired events, the median 1h move was **+0.17%** before archive detection and **+24.60%** after (all 15 events: **+15.14%** after).
2. Open **/app** and sort by **1h After**. Sanctum (SANC) leads at **+146.67%**, then Fluent (BLEND) at **+136.37%**. USELESS is the odd one out: **+12.66%** before and **-8.46%** after.
3. Open the **Sanctum** event. Upbit's notice was detected at **2026-11-13 02:25:01 UTC** (`T`). The baseline 5-minute candle closed **10m 01s** before `T`.
4. The **price chart** marks `T` with an amber line on the CLOUD/USDC Meteora pool's 5-minute candles. SANC moved **-0.47%** in the hour before and **+146.67%** in the hour after.
5. Under the chart, the **onchain buys**: **$193** of buys in the hour before, then **$242,283** across **361 buys** in the detection minute, of which **$76,064** fell in the detection block second and can't be ordered against `T`. The first observed buy after `T` came at **+1s** and links to **Solscan**. All **4/4** key transactions were re-checked on Solana.
6. The **share card** puts both returns, the baseline candle age, the pool and `T` on one 1200×630 PNG. **Download PNG** or **Share on X**.

## Building in public

- **Real data, not a mockup.** The committed snapshot covers **109** archived notices, **15** included events with their 5-minute candles and buys, and **94** exclusions with reasons ([`data/`](data)). The pipeline re-read **59** key transactions on Solana mainnet, and all 59 succeeded on the stated side of `T`.
- **Tested.** **57** unit tests cover the return math, pipeline guards, notice parsing, share cards and the form endpoints (`npm test`), plus a link crawl of the production build that opens every event page and share card (`npm run test:links`).
- **Built in the open.** [25+ commits](https://github.com/fylexcon/priced-in/commits/main) and [2 merged pull requests](https://github.com/fylexcon/priced-in/pulls?q=is%3Apr+is%3Amerged) since Dec 10, with the research, kill tests and build plan in [`research/`](research).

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

- **Why a fixed snapshot:** every page and share card is built from committed JSON, so the site makes **0** CoinGecko or Solana calls at visit time, the numbers can't drift during judging, and anyone can rebuild the same pages from a clone.
- **Why archive detection time:** Upbit publishes no signed timestamp that we can read, so `T` is the moment CryptoListing.ws detected the notice, to the microsecond. The pages say so everywhere, and the baseline candle never includes the candle that contains `T`.
- **Why the Upbit market check:** many Upbit tickers share a symbol with unrelated Solana tokens. A match counts only when CoinGecko shows that same coin trading on Upbit, which dropped **20** look-alike notices.
- **Why buys are netted per transaction:** pool legs of one transaction are combined, and a transaction counts as a buy only if the sender ends up with more of the token, so routing and round trips don't inflate the numbers.

## CoinGecko API usage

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

**Call budget:** the live site costs **0** calls a month, because it only serves the snapshot. The 15 included events needed at least **255** calls in one build (**150** trade pages, **45** hourly candle calls, **15** each for coin details, Upbit tickers, pools and 5-minute candles), plus coin matching for the other 94 notices. Raw responses are cached in `data/cache/`, so a re-run costs nothing until `--refresh`. Even a daily rebuild would stay far below the hackathon plan's **500,000** calls a month.

## Repo map

| Folder | What |
|---|---|
| [`app/`](app) | Next.js App Router: landing page, `/app` events table, `/e/[slug]` event pages and share cards, `/methodology`, components and fonts |
| [`app/api/`](app/api) | Route handlers: `feedback` and `subscribe` |
| [`lib/`](lib) | Pure logic and its tests: return math, pipeline guards, notice parsing, share cards, forms and rate limits |
| [`data/`](data) | The committed snapshot: notices, 15 event files, exclusions and the manifest |
| [`scripts/`](scripts) | `fetch-notices.mjs` (Upbit notice archive) and `build-events.mjs` (CoinGecko and Solana pipeline) |
| [`tests/`](tests) | Link crawl of the production build |
| [`research/`](research) | Idea research, kill tests, feasibility run, build plan and the submission draft |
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
npm run notices              # Upbit notices from the CryptoListing.ws archive
npm run data                 # events, exclusions and snapshot (add -- --only=SANC,CARDS for a partial run)
```

A partial run, or a run with any upstream failure, never overwrites `data/exclusions.json` or `data/snapshot.json`. The feedback and "Get updates" forms need the Resend variables in [`.env.example`](.env.example) and show "opens soon" until they're set. All variables are server-only.

## Limits

- **Small sample.** 15 eligible events, 14 with both one-hour windows. The medians describe this sample, not listings in general.
- **Archive time, not publish time.** `T` is when CryptoListing.ws detected the notice. Upbit may have published slightly earlier, so "before `T`" can include a short time after publication.
- **Survivorship.** Matching uses today's CoinGecko coin and Upbit ticker data, and only the top 3 pools CoinGecko returns today. Delisted markets and older pools can be missed.
- **Candle resolution.** 5-minute candles hide moves inside a candle, the candle containing `T` mixes both sides, and a price can be up to 30 minutes stale at a 1h cutoff (3 hours at 24h). Missing windows show as `n/a`.
- **One-second timestamps.** Solana block times have one-second resolution, so buys in the detection block second are shown apart and never counted as before or after.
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
