# Priced In

**How much had a Solana token already moved when the archive detected its Upbit listing notice?** Priced In lets readers sort the listings, inspect the pool candles and buys behind each return, and share a chart with the underlying timestamps.

[Explore the events](https://pricedin-app.vercel.app/app) · [Download the CSV](https://pricedin-app.vercel.app/events.csv) · [Read the methodology](https://pricedin-app.vercel.app/methodology)

## What the sample shows

We screened [109 archived Upbit spot listing notices](../data/notices.upbit.json). Fifteen tokens had qualifying Solana pools. We recorded a reason for each of the [94 exclusions](../data/exclusions.json).

| Measure | Result |
|---|---:|
| Median return before detection, 14 paired events | +0.17% |
| Median return after detection, same 14 events | +24.60% |
| Median return after detection, all 15 events | +15.14% |
| Events with a larger absolute move before detection | 2 of 14 |
| Detection-minute buys across all 15 tokens | $3,925,497 |

## How to read an event

We use the time CryptoListing.ws detected the notice (`T`). Upbit may have published it earlier. We measure returns at one-hour cutoffs using the latest completed five-minute candle at each cutoff and at `T`. Each event shows the baseline age and the actual close times. A close more than 30 minutes old at these cutoffs leaves the return unavailable.

For [Sanctum (SANC)](https://pricedin-app.vercel.app/e/sanc-upbit-2026-11-13), the archive detected the notice at 02:25:01 UTC on 13 November 2026. The baseline candle had closed 10 minutes and 1 second earlier. SANC fell **0.47%** from 01:20 to 02:15 UTC (55 minutes), then rose **146.67%** from 02:15 to 03:25 UTC (70 minutes). [USELESS](https://pricedin-app.vercel.app/e/useless-upbit-2026-09-08) moved the other way, up **12.66%** before and down **8.46%** after.

We count buys across the mint’s Solana pools in the preceding hour `[T-1h, T)` and the detection minute `[T, T+60s)`. Solana block times have one-second resolution, so these intervals start on whole seconds. SANC had **$193** of buys in the preceding hour and **$242,283** in the detection minute. Of that minute’s total, **$76,064** fell in the detection second. We cannot tell which of those buys preceded detection.

## Data and verification

**Powered by [CoinGecko API](https://www.coingecko.com/en/api)**. CoinGecko matches each Upbit market to an SPL mint and supplies Solana DEX pools, historical candles and trades. We rank the three pools returned for each mint by completed hourly volume in the preceding 24 hours and require at least $1,000. Current market and pool lists can miss delisted assets or older pools.

The [pipeline](../scripts/build-events.mjs) nets swaps per transaction and re-checked 59 key buys on Solana mainnet with `getTransaction` at `finalized` commitment. All 59 succeeded and their block times matched the reported side of detection. Event pages link the signatures to Solscan.

The site, CSV and share cards all use the [same snapshot](../data/snapshot.json). The [README](../README.md) explains how to reproduce the results. This small sample describes past trading activity. The timing of a buy cannot establish prior knowledge.
