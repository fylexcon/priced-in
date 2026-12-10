# Idea candidates: Analytics, Data & Media track (phase 3)

Updated 10 Dec 2026, ~09:45 TR. Inputs: `event-and-judging.md`, `platform.md`, `winners.md`, `whitespace.md`, `data/longtail-github-repos.csv` (82 competitor repos), sibling drafts in `../longtail-agents` and `../longtail-trading` (read 09:05 TR).

Gates (from the brief): 1 not mine / not siblings; 2 fits track; 3 new among past projects and Builder Kit; 4 new outside; 5 CoinGecko is core; 6 Solana is real; 7 real, countable pain; 8 fits 1-1.5 days; 9 demo can't break; 10 shareable in 3 min; 11 can become a product; 12 long-tail bonus.
An idea is dropped at its first failed gate.

## 1. Evidence (source A: real pains)

| # | Pain | Evidence |
|---|---|---|
| E1 | Retail arrives after the move; prices run up before listings and announcements | The Tie (2026): listing returns are "front-loaded before the listing even begins, driven by pre-announcement run-ups"; lead time 1-3 days. https://www.thetie.io/insights/what-does-an-exchange-listing-actually-deliver-in-2026 . Coinbase listing first-day return 32.8%, Binance 22.7% (academic paper) https://loyola.edu/_media/sellinger-business/documents/academics/departments/finance/wealth-management-conference/speakers/J_Li.pdf |
| E2 | Wallets buy before public announcements on Solana | TRUMP: a buyer tried to load up "more than two hours before Trump publicly announced" https://decrypt.co/306872/how-100-million-trump-meme-coin-whale-inside-scoop ; DONT: an "early sniper" bought before the treasury firm's announcement https://decrypt.co/355552/solana-treasury-firm-blames-sniper-suspicious-meme-coin-trades ; FOCAI insiders net $20M https://cointelegraph.com/news/focai-memecoin-insider-trading-solana-profit |
| E3 | Most new tokens die fast | CoinGecko: 68.67% of 18.67M Pump.fun tokens had their last bonding-curve trade on launch day; 4.55% traded after 90 days https://crypto.news/pump-funs-token-factory-has-a-69-launch-day-death-rate-coingecko/ |
| E4 | Volume is faked | One bot drove 23% of Raydium CLMM volume (Bitquery via CMC) https://coinmarketcap.com/academy/article/bitquery-raydium-clmm-wash-trading-bot ; "Solana volume numbers are a lie" https://bitquery.io/blog/solana-volume-numbers-are-a-lie |
| E5 | Bundled / sniper supply hides concentration | Bubblemaps: check bundles before buying https://blog.bubblemaps.io/how-to-analyze-meme-coin-holders-with-bubblemaps/ ; DEXTools 2026 https://www.dextools.io/news/bundled-supply-memecoin-risk-2026 |
| E6 | SOL treasury firms are underwater | >$1.5B paper losses; Forward Industries cost ~$230/SOL https://cointelegraph.com/news/solana-treasury-firms-unrealized-losses-equity-repricing |
| E7 | Profits concentrate in a few early wallets | "losses are mostly borne by those who were too late to invest" https://www.bitquery.io/blog/easy-money-memecoin-retail-investors ; MYSTERY: 90 wallets bought 90% of supply https://cointelegraph.com/news/bubblemaps-flags-mystery-over-90-wallet-launch-sniping-cluster |

Reddit threads did not surface in web search (not verified). Phase 4 will look for direct user quotes.

## 2. All ideas and gates (24)

| # | Src | Idea (mechanism) | Result |
|---|---|---|---|
| 1 | A/C | **Priced In**: for every CoinGecko `/news` item tagged to a Solana token, measure how much of the price move happened before the article was posted (pool OHLCV around `posted_at`), and list the Solana wallets that bought in the hour before (pool trades + RPC wallet age). | **KEEP** |
| 2 | A | Listing Leak Meter: same as #1 but only for CEX listings of Solana tokens | Merged into #1 as an event type (G8: one flow) |
| 3 | A | Exit-liquidity ratio (top holders vs pool depth) | Drop G3: Tidepool, Soundings, exit-door, sellable |
| 4 | A | Bundle / sniper share of supply | Drop G4: Bubblemaps, RugCheck, cabal-check |
| 5 | A/C | **Volume per Human**: rank Solana pools by volume per unique trader (new `unique_traders` field, 6 Dec 2026) and anomalous-trade share | **KEEP** (top 5; G3 is thin: longtail-observatory has "wash-volume anomaly") |
| 6 | A | Copycat-ticker index | Drop G1: sibling agents pain A2; trading notes it too |
| 7 | A | Missing small-cap prices for tax | Drop G1: sibling agents A4 |
| 8 | A | Treasury company underwater tracker | Drop G3: treasurywatch-sol, parity, drawdown-desk; listing idea 4 |
| 9 | A | Launch-day death rate by launchpad | Drop G3: halflife x2, launchpad-survival; CoinGecko's own study |
| 10 | B | **Insight Check**: score CoinGecko AI `/insights` ("why it moved") against what the price did next | **KEEP** as #5 (risk: grades the sponsor's own product) |
| 11 | B/C | **Who Got Paid**: per token, share of realized profit taken by the top traders (`top_traders`), as a league table across Solana tokens | **KEEP** |
| 12 | B/C | **Hollow Pump**: price up while holder count is flat or down (`holders_chart` vs OHLCV) | **KEEP** |
| 13 | B | Cross-chain launch share (where new tokens are born) | Drop G6: no wallet, sign or Solana read beyond CoinGecko; weak G7 |
| 14 | B | Fear & greed vs Solana launches | Drop G7: no user pain |
| 15 | B | Developer-holding overhang | Drop G4: RugCheck and others show dev holdings |
| 16 | B | Trending curse (returns after a pool enters GeckoTerminal trending) | Drop G9: no trending history in the API; we could only record from 10 Dec |
| 17 | C | Live new-token counter from `OnchainNewToken` WS | Drop G3: launch radars crowded |
| 18 | C | Funding vs onchain flow | Drop G2: Trading track |
| 19 | C | xStocks holder-base growth | Drop G3: Builder Kit recipe section 4 (holders + trades) |
| 20 | C | LP-pull radar from `liquidity_events` | Drop G1: sibling trading's provisional pick |
| 21 | C | Treasury buy timing vs SOL price | Drop G3: treasury row crowded |
| 22 | D | **Late Score**: connect a wallet; for each buy, how much of the token's move had already happened, and whether it came after a headline | **KEEP** (top 5; near fill-truth and Wrapped repos) |
| 23 | D | Priced-In browser overlay on news sites / X | Folded into #1 as a later delivery channel (G8 for a standalone build) |
| 24 | D | Perp funding / liquidation analytics; lira-priced views | Drop G1: PerpChute/Ripcord and CashDiff |

### Gate notes for the five kept ideas

| Gate | 1 Priced In | 5 Volume per Human | 22 Late Score | 11 Who Got Paid | 12 Hollow Pump |
|---|---|---|---|---|---|
| 1 Siblings | Clear. Agents has a "why did it move?" listing idea and the market-agent recipe uses `/news`; neither times price vs publish time | Clear (trading deferred wash ranking to us) | Clear | Clear | Clear |
| 2 Track | Strong: people read and share it | Good | Weaker: it's a personal tool (Consumer?) | Good | Good |
| 3 Past/kit | No hit: gh 0 hits for 4 queries; not in 82 repos | Thin: longtail-observatory wash anomaly | Near fill-truth (fill vs arrival price) and Wrapped | Trading recipe uses top-trader PnL for a score | solpulse "holder forensics" near |
| 4 Outside | CabalScanner, Insider Monitor watch wallets, not news timing | Bitquery, DEXTools wash guides | GMGN/Nansen PnL | GMGN, Kolscan | Holder charts on Birdeye/Holderscan |
| 5 CoinGecko core | `/news` (Analyst), pool OHLCV, pool trades | `unique_traders` (6 Dec), trades `is_anomalous` | wallet trades (Solana), OHLCV, news | `top_traders` | `holders_chart`, OHLCV |
| 6 Solana | Reads Solana pool trades; RPC `getSignaturesForAddress` for wallet age; optional wallet connect | Data only via CoinGecko; weak | Wallet connect + wallet reads: strong | Data only; weak | Data only; weak |
| 7 Pain | E1, E2: countable (run-up %) | E4 | E1, E7 | E7 | E5 (partly) |
| 8 Build | One pipeline + static pages; medium | Small | Medium | Small | Small |
| 9 Demo | Precomputed event cache; static JSON | Cache | Needs a sample wallet replay | Cache | Cache |
| 10 Share | Strong: "72% of the move came before the headline" card | Medium | Strong: personal card | Strong: "10 wallets took 80%" | Medium |
| 11 Product | News readers, journalists, traders; weekly "leak league" | Screener feature | Repeat users weak | Feature | Feature |
| 12 Long tail | Strong when we include small Solana tokens with news | Strong | Medium | Strong | Strong |

## 3. Top 5

| Rank | Idea | One-line pitch | Mechanism | CoinGecko endpoints | Solana use | Number we'd show | Biggest risk | Sibling overlap |
|---|---|---|---|---|---|---|---|---|
| **1 (pick)** | **Priced In** | "By the time you read it, it was already priced in. We show how much." | Align each Solana-token news item's `posted_at` with minute/hour pool prices; pre-headline share of the move = move(T-24h→T) / move(T-24h→T+6h); list wallets that bought in the hour before and their wallet age | `/news?coin_id=`, `/onchain/networks/solana/pools/{pool}/ohlcv/minute`, `/onchain/networks/solana/pools/{pool}/trades`, `/onchain/networks/solana/tokens/{addr}/pools` | Solana pool trades; RPC wallet age of pre-headline buyers; wallet connect to check "was I late?" | Median pre-headline share across N events; per-outlet lateness ranking (to measure in phase 4) | News coverage for small Solana tokens may be thin; `posted_at` may lag the source's own time; correlation is not proof of insider trading (frame as "priced in", never as an accusation) | None found. Agents' "why did it move" listing idea and market-agent recipe both use `/news` differently |
| 2 | Volume per Human | "Real crowd or one bot? Volume per unique wallet for every hot Solana pool." | `unique_traders` (m5-h24) vs volume; anomalous-trade share | pools/trending, pool info (`transactions.unique_traders`), trades `include_anomalous` | Weak (CoinGecko onchain data only) | % of trending-pool volume from wallets doing >$X each | Thin G3 (longtail-observatory); weak Solana | Trading deferred wash ranking to us |
| 3 | Late Score | "Connect your wallet: on each buy, how much of the move was already gone?" | Wallet trades → for each buy, fraction of the token's run already done; flag buys after a headline | `/onchain/networks/solana/wallets/{addr}/trades`, OHLCV, `/news` | Wallet connect + reads | "You bought after 81% of the move on 7 of 12 buys" | Near fill-truth and Wrapped repos; fits Consumer too | None |
| 4 | Who Got Paid | "On this token, 10 wallets took 80% of the profit." | Top-trader realized PnL share; league across tokens | `top_traders`, `top_holders` | Weak | Profit share of top 10 | `top_traders` gives only the top list, so "share of all profit" may be unmeasurable | Trading recipe uses top-trader PnL |
| 5 | Insight Check | "Did CoinGecko's AI explain the move right?" | Grade `/insights` claims vs. later price | `/insights`, `market_chart` | Weak | Hit rate of insights | Grades the sponsor's product; small sample | Agents "why did it move" |

**My pick: #1 Priced In** (main). **Backup: #3 Late Score**, which reuses the same price-alignment engine on a wallet instead of a headline. Both can share code; the backup also has the strongest Solana use.

Why #1: it is the only open row with a sharp, checkable number (the winners' pattern in `winners.md`: one sharp truth, timestamp accountability like Trenches.top). It uses an Analyst-only endpoint (`/news`) no competitor in our sample uses for timing. It produces a shareable card per headline.

What would kill #1 in phase 4: fewer than ~50 usable news events for Solana tokens with liquid pools in the last 90 days; or minute OHLCV not reaching back far enough around older posts; or `posted_at` differing from the original publish time by hours.

Network note: from 09:00 TR, TLS connections from this machine to `*.coingecko.com` and `api.geckoterminal.com` are reset (DNS resolves; other sites work). It worked at 00:30 TR. Phase 4 needs this fixed, or a different network or VPN.

## 4. Independent critique (10 Dec ~10:00 TR)

Agreed with me: keep #1 Priced In as the pick and #3 Late Score as the backup.

Where it disagreed or added something:
| Point | Critic | My response |
|---|---|---|
| #1 timestamp | `posted_at` may trail the first public moment, so reporting lag looks like a pre-news rally. Use the earliest attributable public time, link the source, drop recycled stories | Agree. Phase 4 must measure the lag on a sample. This is the main kill test |
| #1 metric | "Share of the move" can exceed 100% or blow up when price reverses | Agree. Show signed returns before and after T (e.g. -24h→T and T→+6h) instead of a ratio |
| #1 scope | Cut wallet-age lookup and outlet rankings for a 1-1.5 day build; ship a few verified event cards linked to Solana swaps | Partly agree. Cut the outlet ranking. Keep a light Solana read (pre-headline buyers linked to Solscan), because Solana integration is a judging criterion; wallet age is first to cut |
| Revive #2 | Revive "Listing Leak Meter" as the narrow first event type (official listing announcements have auditable timestamps); call it "listing announcement timing"; early buying is not proof of a leak | Agree. Start with listing announcements plus clear news events; never use the word "insider" |
| #5 Insight Check | Grades the wrong thing (later returns can't validate an explanation of an earlier move) | Agree. Stays out |
| #2, #4 | Their headline claims exceed the data (unique wallets ≠ people; top-trader list has no denominator) | Agree. Both are weaker than ranked |
| #3 | Could look like a wallet recap; sensitive to the time window | Agree. Make the headline overlay optional so it works from wallet buys and prices alone |

## 5. Sibling check before the stop (10 Dec ~10:05 TR)
Read `../longtail-agents/research/idea-candidates.md` and `../longtail-trading/research/idea-candidates.md` (both saved 08:59). No research/README.md exists in either yet.
- Agents pick: **Claim Check** (fact-check shill claims in crypto chats). Backup: **Call Auditor** (Telegram call history -> entry price -> scoreboard). Flag: Call Auditor and Priced In both line up a timestamped public message with candles. The event source differs (Telegram calls vs. CoinGecko news / listing announcements), the question differs (caller skill vs. how much was priced in before publication), and so does the track. Mild overlap in technique; not in mechanism or main data. If both are picked, keep Priced In off Telegram calls.
- Trading pick: **Liquidity Withdrawal Replay** (liquidity_events). Backup: Settlement Currency Check. No overlap with our top 5.
