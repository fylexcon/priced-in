# Priced In

Priced In shows how Solana DEX prices and buys changed around Upbit spot listing notices. Sort the listings, open an event to compare the hour before and after its notice, and share a PNG of the result. Built during the December 2026 Long Tail hackathon for the Analytics, Data & Media track.

The bundled snapshot covers 109 archived notices and includes 15 events with eligible Solana pools. The dashboard records a reason for each exclusion. [Notice archive snapshot](data/notices.upbit.json) · [Included events](data/events) · [Exclusions](data/exclusions.json)

**Example:** Sanctum (SANC) moved −0.47% in the hour before the tracked notice and +146.67% in the hour after, measured in the CLOUD/USDC pool. [Event data](data/events/sanc-upbit-2026-11-13.json) · [Notice record](https://cryptolisting.ws/listings/upbit-spot-listing-sanc-2026-11-13/)

**Live app:** [longtail-analytics.vercel.app](https://longtail-analytics.vercel.app) · **Demo video:** to be added once recorded.  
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

The app, charts, and share cards build from committed JSON. They work without credentials or CoinGecko and Solana RPC calls at visit time. To rebuild the dataset, copy `.env.example` to `.env`, set `COINGECKO_API_KEY` to a key with access to the historical onchain endpoints, and run `npm run data` before building the app. `SOLANA_RPC_URL` can point to a private endpoint and defaults to Solana's public mainnet endpoint. A Helius URL can include the Helius key. Keep both values private. `npm run notices` fetches the available Upbit notices into the input JSON ahead of a refresh. [Environment template](.env.example) · [Pipeline](scripts/build-events.mjs) · [Notice fetcher](scripts/fetch-notices.mjs)

## How CoinGecko API is used

The pipeline matches listing tickers to Solana mints via CoinGecko's coin list and confirms that the matched coin has an Upbit ticker. It ranks up to three returned pools by completed hourly USD volume in the day before the notice and requires at least $1,000 of volume in the selected pool. The event chart and returns come from that pool's five-minute OHLCV candles. Historical trades for the mint across Solana pools provide transaction-level buy counts and USD volume. The pipeline combines legs by signature and counts net token gains as buys. [Pipeline](scripts/build-events.mjs) · [Return and trade calculations](lib/returns.mjs)

## How Solana is used

The pipeline queries Solana mainnet's finalized `getTransaction` records for selected signatures. It checks transaction success and block time relative to the notice, and records whether the signer matches the sender reported by CoinGecko. Event pages link to the underlying pool, mint, and swap transactions. The snapshot contains 59 successful timing checks. [Pipeline](scripts/build-events.mjs) · [Cached check details](data/events)

## How to read the timing

The notice line uses the time CryptoListing.ws detected the Upbit announcement. A return uses the last fully completed five-minute candle available at each cutoff, within the permitted staleness window. A trade with the same block second as the notice cannot be ordered relative to it. The first-minute total includes that second and discloses its volume separately on the event page. These observations describe timing. Buying before an announcement does not establish prior knowledge. [Return and trade calculations](lib/returns.mjs) · [Notice archive snapshot](data/notices.upbit.json)
