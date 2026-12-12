# Build plan: Priced In

Draft 10 Dec 2026, ~11:15 TR. Times are Turkey (UTC+3). Hard target: submitted by **15 Dec 22:00 TR** (closes 16 Dec 02:59 TR).
Build time available: about 1-1.5 days. Selim also has Raenest (submit 12 Dec) and two other Long Tail repos.

## Stack
| Part | Choice | Why |
|---|---|---|
| App | Next.js (App Router) + TypeScript, static pages from cached JSON | Selim's strength; static = demo can't break |
| Hosting | Vercel (free); live link from milestone M0 | Free; server routes keep the key server-side |
| Charts | TradingView `lightweight-charts` (Apache-2.0) | Candles + vertical marker at T, small bundle |
| Data pipeline | `scripts/build-events.mjs` (Node 18+, no deps) → `data/events/*.json` committed | Cache = replay mode; no live calls in the demo |
| Wallet | `@solana/wallet-adapter` (Phantom, Solflare) | Wallet connect for "your buys" |
| Wallet data | CoinGecko `/onchain/networks/solana/wallets/{addr}/trades` via a Next.js route handler (key server-side) | Analyst endpoint; no indexer |
| Share | `next/og` image per event + X intent link | Shareable card |
| Tests | `node --test` for the returns math and timestamp alignment | Accuracy is the track lens |

## File layout
```
research/                 (kept as is)
scripts/feasibility.mjs   (phase 4 check)
scripts/build-events.mjs  (pipeline: events.input.json -> data/events/*.json)
data/events.input.json    (hand-curated: symbol, mint, exchange, official time T, source URL)
data/events/<slug>.json   (cached candles, returns, pre-hour buyers, news lag)
app/page.tsx              (table: all events, median row, filters)
app/e/[slug]/page.tsx     (event page: chart + T line + returns + buyers + share)
app/e/[slug]/opengraph-image.tsx
app/api/wallet/[addr]/route.ts  (server-side CoinGecko wallet trades, cached)
components/Chart.tsx, components/WalletBuys.tsx, components/Attribution.tsx
lib/returns.ts (+ lib/returns.test.ts)
.env.example              (COINGECKO_API_KEY=, SOLANA_RPC_URL=)
```

## Accuracy rules (from the independent critique)
- T is the exchange's official announcement time, with a link to the notice. CoinGecko `posted_at` is never T; it only feeds a "news lag" column.
- Show signed returns (T-24h→T, T-1h→T, T→+1h, T→+6h). No "share of the move" ratio.
- Pre-hour buyers are shown as facts with Solscan links. Never use the word "insider". Footnote: "Buying before an announcement is not proof of prior knowledge."
- An event without minute candles around T is shown as "insufficient data", never interpolated.
- "Data by CoinGecko API" on every page (attribution guide).

## Milestones (reordered after the independent review: prove the data before any UI)
| # | When (TR) | Build | Acceptance | Command |
|---|---|---|---|---|
| M1a | As soon as CoinGecko is reachable (target 11 Dec 13:00-15:00) | Run `scripts/feasibility.mjs` on ONE verified event (official notice time, canonical mint, pool active before T) | Candles at all 5 cutoffs; one return checked by hand; trades/range paginates; 2 swaps checked on Solscan | `node scripts/feasibility.mjs` |
| Gate | right after M1a | **Go / no-go.** No candles → drop the concept (the backup needs candles too, so return to the phase 3 list). No historical swaps → cut wallets | | |
| M0 | 11 Dec 15:00-16:00 | Scaffold Next.js, `.env.example`, README skeleton; deploy to Vercel | Live URL; no key in client bundle | `npm run build` |
| M1b | 11 Dec 16:00-22:00 | `data/events.input.json`: all consecutive Upbit spot listing notices in a fixed window, exclusions with reasons; pipeline → `data/events/*.json`; returns tests | ≥3-5 verified Solana events (10+ if time allows); `npm test` passes | `npm run data && npm test` |
| M2 | 12 Dec 10:00-18:00 | Table and event pages with T marker, returns at one-hour cutoffs, actual candle spans, notice link, named pool, verified swap signature, attribution and mobile chart | Static build; mobile OK; live deploy | `npm run build` |
| M3 | 13 Dec 09:00-14:00 | Screenshot-ready share card (static OG image) | Card per event | `npm run build` |
| Stretch | 13 Dec 14:00-20:00 | Wallet connect → "your buys before/after T" (server route, key server-side), sample wallet | Works or cleanly hidden | manual |
| Freeze | **13 Dec 20:00** | Bug fixes only after this | | |
| Docs | 14 Dec 10:00-16:00 | Root README (setup, "How CoinGecko API is used", "How Solana is used", 2-4 screenshots), submission text | Fresh clone → README steps → app runs | fresh-clone test |
| Video | 14 Dec 16:00-20:00 | Record the 3-min demo | ≤3:00, public link | |
| Buffer | 15 Dec 10:00-20:00 | Fixes; add new listings | | |
| Submit | **15 Dec ≤22:00** | Superteam Earn submission | | |

## Cut list (in this order if late)
1. Blink / Solana Action, replay animation, Jupiter, exchange filters (already out of the core).
2. News-lag column.
3. Repeat-wallet count.
4. Wallet connect (stretch).
5. OG image → plain screenshot.
Keep the archive detection time, returns at one-hour cutoffs, actual candle spans, named pool and swap signature on each card.

## Working method (phase 6)
Code is written in small steps, one milestone at a time, and each result is checked before the next. A second-pass audit covers the pipeline math and the API-key handling before the freeze.

## Open blockers
- CoinGecko and Solana RPC are blocked from Selim's PC (since 10 Dec ~09:00 TR). M1 needs either the network fixed or the pipeline run elsewhere (GitHub Actions with the key as a repo secret, or Vercel build). The Vercel build runs outside this network, and that is the production design anyway. **Needs Selim's OK.**
