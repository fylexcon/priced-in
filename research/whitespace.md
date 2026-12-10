# Whitespace map: Analytics, Data & Media track

Written 10 Dec 2026, ~09:20 TR. Sources:
- `research/data/longtail-github-repos.csv`: 82 public GitHub repos that name this hackathon. Found with `gh search repos` (created after 25 Nov 2026) and `gh search code --filename README.md` for "Long Tail hackathon CoinGecko", "Superteam Long Tail" and "Analytics, Data & Media". Read 10 Dec, 00:20 TR.
- `research/data/projects.csv`: 92 past analytics projects from Colosseum, CoinGecko MCP hackathon, SendAI, Superteam Earn and DoraHacks (winner flags spot-checked in `winners.md`).
- Builder Kit recipes: https://faint-thicket-5vqq.here.now/ (read 10 Dec, 00:35 TR).
- Sibling drafts: `../longtail-agents/research/idea-candidates.md` and `../longtail-trading/research/idea-candidates.md` (read 10 Dec, 09:05 TR).

Submissions on Superteam Earn are hidden: the public submissions API returns `{"submission":[]}` (see `event-and-judging.md`). The GitHub sample is therefore our best view of direct competitors. It is biased toward builders who push early and name the hackathon. With 307 entries in this track, expect each "Crowded" row to hold several times the counts below.

## 1. Topics (counts = Long Tail repos seen on GitHub / past projects in projects.csv)

| # | Topic | Long Tail repos (examples) | Past | Status |
|---|---|---|---|---|
| 1 | Token risk / rug score / due diligence | 20+ (canise, rugscout, cabal-check, ScamHound, tokendetective, solanascope, longtail-sentinel x2, token-due-diligence-agent) | many | Crowded |
| 2 | New-pool scout / launch radar | 8+ (long-tail-scout x3, meme-coin-launch-radar, compi-scout) | some | Crowded |
| 3 | Launchpad survival / token lifespan | 6+ (halflife x2, launchpad-survival, longtail-pulse, Dmancanjam, topology, survival dashboard) | CoinGecko's own study | Crowded (also listing idea 1) |
| 4 | Exit depth / sellable liquidity | 6+ (Tidepool, Soundings, exit-door, sellable, long-tail-radar, taillens) | few | Crowded |
| 5 | Narrative / sector rotation | 3+ (longtail-pulse, Dmancanjam, SectorScope, regime-radar) | some | Crowded (listing idea 2) |
| 6 | Daily brief / recap card | 4+ (SolanaScope, solscope, Long Tail Daily, geckoscope-studio) | some | Crowded (listing idea 5) |
| 7 | Treasury company stress / mNAV | 3 (treasurywatch-sol, parity, sol-drawdown-desk) | 0 | Some (listing idea 4) |
| 8 | xStocks premium / weekend gap | 3 (offbell, xstock-premium-radar, tailproof) | 0 | Some, and Builder Kit recipe section 5 |
| 9 | Wash volume / bot volume | 2+ (longtail-observatory, solpulse) + Product Hunt scanner | some | Some |
| 10 | Holder forensics / bundles / snipers | 3+ (solpulse, cabal-check, whale-radar) + Bubblemaps | many outside | Crowded outside |
| 11 | Wallet Wrapped / recap | 3 (markeljan "Day in the Trenches", purrfolio-recap, sua-semana) | some | Some |
| 12 | Swap execution cost vs. market | 2 (fill-truth, tailproof) | 0 | Some (trading listing example) |
| 13 | Call / KOL grading | 1 (callproof-cg) + Kolscan, Kaizen outside | few | Some (sibling agents draft) |
| 14 | Embeddable charts for writers | 2 (longtail-pulse "embeddable studio", treasurywatch "embeddable") | 0 | Some (listing idea 3) |
| 15 | Generic Solana dashboard | 3+ (solana-pulse, Memescope, Sol_Vision) | many | Crowded, weak |
| 16 | Whale tracking / smart money | 2 (whale-radar-ai) + Nansen, GMGN outside | many | Crowded outside |
| 17 | Paper trading / screener | 3 (paperswap, tailwatch x2) | some | Other track |
| 18 | Payments / ticketing / remittance | 6 (sides, stableway, bahtroute, takehome, nisab, linklock) | - | Other track |
| 19 | LP withdrawal events | 0 here; sibling trading pick (liquidity_events) | 0 | Taken by sibling |
| 20 | Copycat / same-ticker tokens | 0 here; sibling agents pain A2 | 0 | Taken by sibling |
| 21 | Missing small-cap prices for tax | 0 here; sibling agents A4 | 0 | Taken by sibling |
| 22 | News timing vs. price ("was it priced in / who knew") | 0 | 0 (gh: 0 hits for 4 queries) | **Open** |
| 23 | AI Coin Insights accuracy (grading CoinGecko /insights) | 0 | 0 | Open, but sponsor-awkward |
| 24 | Profit concentration per token (top_traders) | 0 direct; Trading recipe uses top-trader PnL | 0 | Thin |
| 25 | Holder count vs. price divergence (holders_chart) | 0 direct; solpulse "holder forensics" near | 0 | Thin |
| 26 | Cross-chain launch share (where new tokens are born) | 0 | 0 | Open, weak Solana use |
| 27 | Developer holding / supply breakdown overhang | 0 direct; rug checkers near | 0 | Thin |
| 28 | Fear & greed vs. Solana launch activity | 0 | 0 | Open, thin insight |
| 29 | Derivatives funding for Solana tokens | 0 here | some | Other track (trading) |
| 30 | Stablecoin settlement / peg | 0 here; sibling trading C1 | 0 | Taken by sibling |

## 2. Builder Kit recipes (not allowed as a reskin)
From https://faint-thicket-5vqq.here.now/ and `platform.md`:
1. **Tokenized stocks on Solana** (this track): RWA share, issuers, where it trades, holders + trades, price moves while the US market is closed, issuers by market cap.
2. **Screener with a decision log** (Trading): megafilter + token info + top holders + top traders' PnL -> 0-100 score.
3. **24/7 market agent** (AI Agents): `/news`, `/insights`, trending and movers matched to a wallet's holdings.
4. **Wallet interface** (Consumer): balances and PnL for one wallet.

Note for row 22: recipe 3 uses `/news` too, but to tell a holder "here is news about your coin". It does not time the price move against the publish time. Our mechanism must stay on timing, or it is a reskin.

## 3. The obvious ideas for this track
The five listing prompts are the obvious ideas, and all already have GitHub entrants:
1. Launchpad survival study -> rows 3 (6+ repos).
2. Narrative rotation tracker -> row 5.
3. Live chart embeds for writers -> row 14.
4. Treasury company risk tracker -> row 7.
5. Daily market recap generator -> row 6.

Plus the generic "token risk score" (row 1), the most crowded topic of all tracks.

Rule for phase 3: an idea in a Crowded or Some row needs a clearly new mechanism, not a new angle on the same numbers. Open rows are 22, 23, 26 and 28; thin rows are 24, 25 and 27.
