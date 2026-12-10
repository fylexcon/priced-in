# Priced In

Priced In shows how Solana DEX prices and buys changed around Upbit spot listing archive detections. Sort the listings, open an event to compare the hour before and after archive detection, and share a PNG of the result. Built during the December 2026 Long Tail hackathon for the Analytics, Data & Media track.

The bundled snapshot covers 109 archived notices and includes a 15-token eligible archived sample (listed in `data/snapshot.json`). Across the 14 paired events with both 1h-before and 1h-after completed candles, the median 1h move before archive detection was +0.17% and the median 1h move after was +24.60% (across all 15 events, the 1h-after median is +15.14%). The dashboard records a reason for each of the 94 exclusions. [Snapshot manifest](data/snapshot.json) · [Notice archive snapshot](data/notices.upbit.json) · [Included events](data/events) · [Exclusions](data/exclusions.json)

**Example:** Sanctum (SANC) moved −0.47% in the hour before archive detection (`2026-11-13 02:25:01 UTC`, with its baseline 5-minute candle closing at `02:15:00 UTC`, `10m 01s` before detection) and +146.67% in the hour after, measured in the CLOUD/USDC pool. [Event data](data/events/sanc-upbit-2026-11-13.json) · [Archive notice record](https://cryptolisting.ws/listings/upbit-spot-listing-sanc-2026-11-13/)

**Live app:** [pricedin-app.vercel.app](https://pricedin-app.vercel.app) · **Demo video:** to be added once recorded.  
Built from scratch during the Long Tail hackathon (from 1 Dec 2026).

## Screenshots

![Priced In dashboard showing 15 Upbit Solana listing events](docs/screenshots/dashboard.png)

![Sanctum event page with 5-minute candle chart and notice line](docs/screenshots/event-sanc.png)

![Sanctum static 1200x630 share card](docs/screenshots/share-card-sanc.png)

![USELESS static 1200x630 share card](docs/screenshots/share-card-useless.png)

## Run locally

Use Node.js 24 and npm. From a fresh clone, run:

```bash
npm ci
npm test
npm run build
npm start
```

Open [localhost:3000](http://localhost:3000). Try the [Sanctum event](http://localhost:3000/e/sanc-upbit-2026-11-13) and **Download PNG** in its Share Card section. For development, use `npm run dev` in place of `npm run build` and `npm start`.

The app, charts, and share cards build from committed JSON listed in `data/snapshot.json` (and filtered against `data/exclusions.json`). They work without credentials or CoinGecko and Solana RPC calls at visit time. To rebuild the dataset, copy `.env.example` to `.env`, set `COINGECKO_API_KEY` to a key with access to the historical onchain endpoints, and run `npm run data` before building the app. Partial `--only` runs and runs with upstream/schema failures never overwrite `data/exclusions.json` or `data/snapshot.json`. `SOLANA_RPC_URL` can point to a private endpoint and defaults to Solana's public mainnet endpoint. A Helius URL can include the Helius key. Keep both values private. `npm run notices` fetches and validates the available Upbit archive notices into the input JSON ahead of a refresh. [Environment template](.env.example) · [Pipeline](scripts/build-events.mjs) · [Notice fetcher](scripts/fetch-notices.mjs) · [Snapshot manifest](data/snapshot.json)

### Tests

- `npm test`: unit tests (returns math, pipeline guards, share cards, feedback and signup endpoints with the Resend API mocked, link crawler).
- `npm run test:links`: after `npm run build`, starts the production server and crawls every internal link, image, event page and share card, checks the 404 page, and checks that the form endpoints degrade without env vars.
- `npm run check`: all of the above.

### Feedback and update emails

The feedback form (`/api/feedback`) and the "Get updates" signup (`/api/subscribe`) send through [Resend](https://resend.com). Set these server-side env vars (never `NEXT_PUBLIC_`); without them the forms show an "opens soon" state:

| Variable | Used for |
|---|---|
| `RESEND_API_KEY` | Both endpoints |
| `FEEDBACK_TO_EMAIL` | Inbox that receives feedback |
| `FEEDBACK_FROM_EMAIL` | Optional sender, defaults to `Priced In <onboarding@resend.dev>` |
| `RESEND_AUDIENCE_ID` | Audience that receives pending signups |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | Optional shared rate limiter. Also accepts the Vercel integration's `KV_REST_API_URL` and `KV_REST_API_TOKEN`. |
| `FEEDBACK_DAILY_LIMIT` | Optional cap for feedback emails per 24-hour window. Defaults to 50. |

`PUBLIC_REPO_URL` (optional, build time): the GitHub link in the footer and on the methodology page appears only when this is set, so visitors never hit a 404 while the repository is private.

Both endpoints accept same-origin JSON requests of up to 8 KiB. They validate input, drop honeypot submissions, and rate-limit per client and endpoint using keyed hashes of visitor addresses. The limits and feedback cap are shared when Redis is configured. With credentials left empty they apply per instance. Incomplete credentials or an unavailable Redis server pause submissions.

Resend processes form submissions. A feedback reply address is optional. Update signups require consent and are saved in Resend as unsubscribed pending confirmation. This flow sends no confirmation messages. Confirm addresses before activating them for product updates.

## How CoinGecko API is used

The pipeline matches listing tickers to Solana mints via CoinGecko's coin list and confirms that the matched coin has an Upbit ticker. It ranks up to three returned pools by completed hourly USD volume in the day before archive detection and requires at least $1,000 of volume in the selected pool. The event chart and returns come from that pool's five-minute OHLCV candles. Historical trades for the mint across Solana pools provide transaction-level buy counts and USD volume. The pipeline combines legs by signature and counts net token gains as buys. [Pipeline](scripts/build-events.mjs) · [Return and trade calculations](lib/returns.mjs)

**Limitations (survivorship & pool selection):** Token matching relies on current CoinGecko coin and Upbit ticker state, and pool selection ranks only CoinGecko's top 3 currently returned Solana pools, so delisted markets or historical pools outside that shortlist can be excluded or missed.

## How Solana is used

The pipeline queries Solana mainnet's finalized `getTransaction` records for selected signatures. It checks transaction success and block time relative to archive detection `T`, and records whether the signer matches the sender reported by CoinGecko. Event pages link to the underlying pool, mint, and swap transactions. The snapshot contains 59 successful timing checks. [Pipeline](scripts/build-events.mjs) · [Cached check details](data/events)

## How to read the timing

The amber vertical line uses `T`, the timestamp when CryptoListing.ws detected the Upbit announcement in its archive (not an exchange-signed publish timestamp). A return uses the last fully completed five-minute candle available at each cutoff, up to 30 minutes stale at 1h cutoffs (3 hours at 24h); each event page displays the baseline candle close time, its age before detection (e.g. `10m 01s` for SANC), and exact candle close spans. A trade in the detection block second `T` cannot be ordered relative to archive detection. Detection-minute totals cover `[T, T+60s)` including `T` (disclosing `T`'s volume separately), and first observed buy searches `[T+1s, T+59s]`. These observations describe timing. Buying before an announcement does not establish prior knowledge. [Return and trade calculations](lib/returns.mjs) · [Notice archive snapshot](data/notices.upbit.json)
