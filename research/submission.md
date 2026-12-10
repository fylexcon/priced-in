# Priced In submission draft

**Live app:** https://longtail-analytics.vercel.app  
**Demo video:** to be added after recording  
**Screenshots:** [Dashboard](../docs/screenshots/dashboard.png) · [Sanctum event](../docs/screenshots/event-sanc.png) · [SANC card](../docs/screenshots/share-card-sanc.png) · [USELESS card](../docs/screenshots/share-card-useless.png)

## Superteam Earn description

When Upbit announces a spot listing, how much has the token already moved on Solana? Priced In turns each tracked notice into an interactive event page and a shareable card. Sort the Upbit listings, compare equal one-hour windows on either side of the notice, and open the pool and swap records behind each result.

The snapshot screened 109 notices and includes 15 qualifying events. Sanctum moved −0.47% before the notice and +146.67% after it. USELESS moved +12.66% before and −8.46% after. The contrast is why we built a comparison tool that traces individual events back to the data. [Snapshot](../data/events) · [Notice log](../data/notices.upbit.json) · [Exclusions](../data/exclusions.json)

CoinGecko supplies the Upbit market matches, Solana pools, historical candles, and historical swaps. Solana mainnet lets us independently check the success and timestamp of selected signatures. The app and PNG cards are built from the same cached snapshot. [Pipeline](../scripts/build-events.mjs) · [Setup and methodology](../README.md)

## Demo script (2:55)

| Time | On screen | Voiceover |
|---|---|---|
| 0:00–0:20 | Dashboard. Sort the table by 1h After. | “When Upbit announces a listing, has the token already moved on Solana? Priced In takes the notice time and puts the same one-hour window on either side. This snapshot screened 109 announcements and found 15 qualifying Solana events.” |
| 0:20–0:55 | Open SANC. Select **Focus ±3h** and point to the amber notice line and return tiles. | “For Sanctum, the selected pool moved down 0.47 percent in the hour before the notice and up 146.67 percent in the hour after. The line is when the notice was detected. The returns use completed candles in the same pool.” |
| 0:55–1:30 | Scan the SANC buys and click the first buy group's signature to open Solscan. | “The hour before had $193 of buys across all its Solana pools. The first minute shows about $242,000, including about $76,000 in the notice’s own second. Solana timestamps have one-second resolution, so we show that amount separately. The largest trade in the first confirmed second after the notice links back to Solana.” |
| 1:30–1:55 | Back to the dashboard. Open USELESS and show its return tiles. | “USELESS tells a different story. It was up 12.66 percent before the announcement and down 8.46 percent afterward. This is a timeline. A buy before the notice does not tell us what the buyer knew.” |
| 1:55–2:20 | Open SANC's **Share Card** and download the PNG. | “Each event has a downloadable card with both returns, the named pool, and the time of the notice. It gives people a result they can share and a page where readers can inspect the evidence.” |
| 2:20–2:55 | Show the exclusions disclosure, then the README and SANC event page. | “CoinGecko connects the Upbit market to the Solana mint and provides the historical candles and trades. Solana RPC checks selected signatures at build time. Everything on screen comes from the committed snapshot, so this demo also runs locally. Here's the setup and the reason each other notice was excluded.” |

Recording fallback: build and run the same snapshot locally using the README. Keep the SANC and USELESS cards open for a cutaway if browser navigation stalls. [README](../README.md) · [SANC data](../data/events/sanc-upbit-2026-11-13.json) · [USELESS data](../data/events/useless-upbit-2026-09-08.json)

## Judge questions

**How does this differ from the Builder Kit recipes?** The core is an event study. It anchors prices to an independently sourced Upbit notice, compares equal windows, and exposes exclusion and transaction-timing rules so the viewer can reproduce the comparison. [Builder Kit comparison](whitespace.md) · [Calculations](../lib/returns.mjs)

**Why Solana?** The study concerns trades that actually occurred in Solana pools around the notice. Mainnet RPC gives the success and block time for selected signatures, which the event page links for inspection. [Pipeline and RPC checks](../scripts/build-events.mjs)

**What does CoinGecko add beyond a DEX API?** In one pipeline, it identifies the Upbit-listed asset, resolves its Solana mint, ranks candidate pools with historical volume, and supplies historical candles and cross-pool trades. The spot-market match reduces ticker collisions before any chart is generated. [Pipeline](../scripts/build-events.mjs)

**Who would keep using it?** Market reporters and Solana research desks could compare successive listings and cite an event card without recreating the event study. That use case is a hypothesis. Recurring usage is not verified. [Product research](priced-in-report.md)

## Submission checklist

- [x] Verify the deployed homepage and event PNG on the production domain. Add the live app link to the README and entry.
- [ ] Record the demo, confirm the video is at most three minutes, and add its public link to the README and entry.
- [ ] Get Selim's go-ahead for public visibility and verify the repository opens while signed out.
- [ ] Submit the entry with the links and screenshot set.
