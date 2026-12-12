# Research summary: Analytics, Data & Media track

Updated 10 Dec 2026, ~11:45 TR. For: Selim.

## The pick: Priced In
**Did this token's Solana pool move before or after the listing notice?** We compare returns at one-hour cutoffs around archive detection using the latest completed five-minute candles. Actual spans vary. We show the pool, notice and verified swap signatures, including quiet and negative cases.

After the independent review (`priced-in-report.md` section 9), the scope is 3-5 verified events minimum (10+ if time allows). Wallet connect is a stretch goal. Repeat-wallet counts, news lag, Jupiter and filters are cut from the core.

- The **event time** is when CryptoListing.ws detected the Upbit notice. The exchange may have published it earlier.
- The **numbers** are signed returns using CoinGecko onchain OHLCV at the 24h and 1h cutoffs before detection and the 1h and 6h cutoffs after it.
- The **buys** come from CoinGecko `trades/range` across the mint's Solana pools in the preceding hour and detection minute. Buying early cannot establish prior knowledge.
- The **Solana part for users** is wallet connect: "your buys on this token, before or after the announcement?" (reuses the backup's engine).

## Why it beats the backup (Late Score)
| | Priced In | Late Score |
|---|---|---|
| Track fit ("people read and share it") | Public table + cards, newsworthy each listing | Personal tool; closer to Consumer |
| Collisions | Partly taken: listing trackers exist (NewCoinListings.com, CryptoListing.ws), but none use the onchain pre-window or Solana wallets | markeljan/longtail "Day in the Trenches" (trade-annotated candles + PnL) is close |
| Solana use | Onchain trades + buyer wallets + wallet connect | Wallet connect + reads (stronger) |
| Outcome | Late Score becomes the wallet feature inside Priced In | |

## What must be verified before building (needs CoinGecko access)
1. Minute OHLCV and `trades/range` return data around a real event (SANC, Upbit, 2026-11-13 02:31 UTC). Run: `node scripts/feasibility.mjs`.
2. Enough events: ≥20 Solana-token listings (Upbit / Binance / Bithumb / Bybit / OKX / Coinbase) in ~120 days with a liquid Solana pool.
3. Credits and latency per event (script output).
4. `/news` lag vs. the official time on ~20 items (for the news-lag column only).

**Blocker:** since 10 Dec ~09:00 TR, Selim's PC can't reach CoinGecko, Solana RPC, Jupiter or the exchanges (TLS reset). Fix the network, or approve running the data pipeline in a GitHub Action or the Vercel build, which run outside this network and are the production design anyway.

## Files
- `event-and-judging.md`: rules, judging, prizes, counts (307 entries in this track on 9 Dec 21:25 UTC).
- `platform.md`: CoinGecko endpoints, plan limits, underused data; Solana tools and demo traps.
- `winners.md`: past winners and the pattern that wins ("one sharp, checkable truth").
- `whitespace.md`: 30 topics; 82 competitor repos.
- `idea-candidates.md`: 24 ideas, gates, top 5, independent critique, sibling check.
- `priced-in-report.md`: phase 4 deep check (evidence, kill tests, collisions, feasibility, demo, product, scoring, backup).
- `build-plan.md`: stack, layout, milestones, freeze, cut list.
- `data/`: competitor repos, past projects, track listing text, collision search, feasibility output (once run).
