# Priced In: phase 4 deep check

Updated 10 Dec 2026, ~11:00 TR. Main pick, chosen by Selim. The backup (Late Score) is checked more lightly in section 8.

**Pitch:** "By the time you read it, it was already priced in. Priced In shows how much."
**What it does:** It takes a public event about a Solana token, mainly an official exchange listing announcement and also a news story. It pins the exact public timestamp T onto the token's Solana pool candles, and shows:
1. the signed return before T (T-24h→T and T-1h→T) and after T (T→+1h and T→+6h). These are plain returns, not a ratio, per the critic.
2. the wallets that bought in the hour before T, with their size and Solscan links. This is a fact about onchain trades, never a claim of insider trading.
3. a running table across all events: "median pre-announcement run-up", plus a "news lag" column. The lag is the gap between the official time and when CoinGecko's `/news` posted the story.

Network status for this report: since ~09:00 TR on 10 Dec, this PC cannot reach *.coingecko.com, api.geckoterminal.com, api.mainnet-beta.solana.com, api.jup.ag, binance.com, okx.com, upbit.com or coinbase.com. The TLS connection is reset; Google, GitHub and superteam.fun work. Every check that needs those hosts is marked **not run: network blocked**. Per HEAD, no proxy or workaround was used.

## 1. Is the problem real?

| Evidence | Source |
|---|---|
| Listing returns are "front-loaded before the listing even begins, driven by pre-announcement run-ups"; lead time 1-3 days | The Tie, 2026: https://www.thetie.io/insights/what-does-an-exchange-listing-actually-deliver-in-2026 |
| First-day return around listing announcements: Coinbase 32.8%, Binance 22.7% | J. Li (academic paper): https://loyola.edu/_media/sellinger-business/documents/academics/departments/finance/wealth-management-conference/speakers/J_Li.pdf |
| Upbit listing of Sanctum (SANC), Nov 2026: flat near $0.0436 through 12 Nov, then "more than doubled in the hour of Upbit's 02:31 UTC announcement" (Solana onchain trades) | Solana Compass: https://solanacompass.com/news/upbit-lists-sanctums-sanc-on-krw-btc-and-usdt-markets-as-the-former-cloud-token-doubles-on-solana |
| Other Solana-token listings in Nov 2026: Upbit CARDS (5 Nov), Coinbase CARD (7 Nov notice) | https://solanacompass.com/news/upbit-lists-collector-crypts-cards-on-krw-btc-and-usdt-markets-as-solana-dex-volume-spikes , https://en.coin-turk.com/coinbase-to-delist-4-tokens-adds-solana-based-card-updates-aero-and-velo/ |
| Wallets buying before public announcements on Solana: TRUMP (buyer "more than two hours before" the announcement), DONT sniper, FOCAI insiders $20M | https://decrypt.co/306872/how-100-million-trump-meme-coin-whale-inside-scoop , https://decrypt.co/355552/solana-treasury-firm-blames-sniper-suspicious-meme-coin-trades , https://cointelegraph.com/news/focai-memecoin-insider-trading-solana-profit |

Users: news readers and traders who act on headlines (crypto Twitter, Telegram channels, Korean "Upbit listing" traders), and crypto journalists. Not verified: direct user quotes (Reddit did not surface in search).

**Findings that would kill the idea**

| Kill test | Status |
|---|---|
| K1. Official listing announcements must have exact public timestamps | **Passed for Upbit/Binance/Bithumb via a third party; partly via docs.** CryptoListing.ws publicly lists detection times to the microsecond (read 10 Dec), and NewCoinListings.com shows announcement times. Exchange-side: Bybit's announcement API is documented as keyless, with a ms `dateTimestamp` ("author fills") and a `publishTime` field: https://bybit-exchange.github.io/docs/v5/announcement . Binance's official CMS docs show `publishDate` in ms for catalog 48 (New Cryptocurrency Listing), but the list endpoint (bapi) is undocumented and "not public": https://developers.binance.com/docs/cms/announcement , https://dev.binance.vision/t/coin-listing-announcement-information/15081 . OKX, Upbit, Coinbase: not verified (sites blocked); Upbit's API returned HTTP 402. Fallback: enter events by hand from the notice page, with the source link on each card |
| K2. CoinGecko `posted_at` vs first public time (critic's main trap) | **Re-scoped, not run.** The event time is now the exchange's own announcement time, so `posted_at` is never used as T. It only feeds a "news lag" column. One sample from CoinGecko's changelog: `posted_at` 2026-05-27T10:27:57Z for a Crypto Briefing article dated 27 May 2026. The article's exact publish minute is not verified. Measuring the lag on 20 items needs the API: **not run: network blocked** |
| K3. Enough events: we need ≥20 Solana-token listing events with a liquid Solana pool in the last ~120 days | **Not verified.** Found 3 in Nov 2026 by web search (SANC, CARDS, CARD). NewCoinListings.com shows 24 Upbit listings in the last 30 days (all chains), so the Solana share is the open question. Earlier Solana listings on Upbit (ORCA, JTO, WIF, MEW, MOODENG, SKR, SLX) were also found; their dates are older or not verified |
| K4. 5-min pool candles must reach back to the event date, and trades/range must return the pre-hour buyers | **Not run: network blocked.** The docs list `/trades/range` for pools as Analyst+ with `per_page` up to 300; its timestamp parameter names are unverified (the script tries both `from/to` ISO and `from_timestamp/to_timestamp`) |

## 2. Collision search (deeper)
Full search log: `research/data/priced-in-collisions.md` (10 Dec). **Verdict: partly taken.** I spot-checked the two nearest sites live on 10 Dec ~11:30 TR:
- **NewCoinListings.com** (read): a 14-exchange running table of listing announcements with returns **after** the announcement (5 min / 1 h / 24 h / 7 d), the announcement time, and "33% of the new coins here were higher a week after". It shows no pre-announcement window, no onchain data and no wallets. It also shows "New listings by exchange, 30 days: Upbit 24, MEXC 17, Bithumb 10, KuCoin 8, HTX 7", which helps K3. https://newcoinlistings.com
- **CryptoListing.ws** (read): a paid WebSocket feed of Binance/Upbit/Bithumb/Robinhood listing notices with microsecond detection timestamps (e.g. "UPBIT $IOTX Spot Listing 09/12/2026 11:40:01.459428 UTC"), and announcements since Apr 2026. The search log reports per-event charts and share images; I did not verify those (only the home page was read). https://cryptolisting.ws
- **Thanh-Van-2001/binance-listing-runup** (created 7 Dec 2026, checked with `gh api`): "Pre-registered event study: price run-ups on Gate.io before Binance listing announcements". It is an academic repo with the same -24h vs +24h math on CEX candles. It has no UI, no onchain data and no Solana.
- **Solidus Labs HALO**: a closed B2B tool for insider detection on ERC-20 DEXs (from the search log, not verified).

**What this changes:** "listing announcement + price chart + table" is taken. Our project is only new on two points:
1. **The pre-window is onchain.** A Solana token trades on Solana DEXs before a CEX lists it, so the run-up before the announcement shows up in Solana pool data. CEX-based trackers cannot see it.
2. **Wallets that keep showing up early.** We track Solana wallets that bought in the hour before the announcement and flag those that did it before two or more different listings. It is stated as fact, never as an accusation.

The pitch must lead with these two points, and never with "a listing tracker".

Earlier checks, 10 Dec:
- `gh search repos`: "crypto news price impact", "news front running crypto", "insider trading crypto detection onchain", "pre-announcement price drift crypto", "before the headline crypto", "insider wallets news solana" → 0 repos each. "coingecko news" → 4 repos (news scrapers and a Telegram news bot; none compare timing).
- 82 Long Tail competitor repos: none uses announcement or news timing.
- Web: CabalScanner (Colosseum agent hackathon; wallets buying within 60 s of a leader), Solana Insider Monitor (watches chosen wallets), Nansen/Arkham/GMGN (smart-money labels). None aligns an official announcement time with the price path per event.
- Nearest in media: Solana Compass articles already describe onchain moves around Upbit listings (one article per event, by hand). That is the manual version of our output, which is evidence of demand and also our closest "competitor".
- Academic and research work (The Tie, Messari, J. Li) measures listing effects in aggregate, not as a live, per-event, Solana-onchain tool.

## 3. Feasibility with real data
Script: `scripts/feasibility.mjs`, events in `scripts/events.sample.json`. Run: `node scripts/feasibility.mjs`. The output goes to `research/data/feasibility-output.json`.

For each event it calls:
- `/search`, then `/coins/{id}` to get the Solana mint.
- `/onchain/networks/solana/tokens/{mint}/pools` to get the top pool.
- `/onchain/networks/solana/pools/{pool}/ohlcv/minute?aggregate=5&before_timestamp=T+6h&limit=400`.
- `/onchain/networks/solana/pools/{pool}/trades/range` for the hour before T.
- `/news?coin_id=`.
- Solana RPC `getSignaturesForAddress(pool)` and Jupiter Price v3 for the mint.
- `/key` before and after, to measure credits.

Planned budget: ~6 CoinGecko calls per event; a 30-event backfill is about 200 calls, and a daily refresh about 50. That is far under 500 RPM / 500k per month. **Estimate, not measured.**

Status: `node --check` passes. Run attempt at ~10:50 TR: `curl -s -m 10 https://api.coingecko.com/api/v3/ping` → exit 35 (TLS reset). **Not run: network blocked.** The Solana RPC and Jupiter checks were also **not run** (same block).

Production note: the app will fetch data at build time or from a server route on Vercel, or in a scheduled GitHub Action. Those run outside this PC's network. That is how the app works anyway (the key stays server-side). It is not a workaround for phase 4, so it was not used here.

## 4. The 3-minute demo
| Time | Scene | On screen |
|---|---|---|
| 0:00-0:15 | Hook | "When Upbit listed SANC, was the move before or after the announcement?" Card flips: pre-hour and post-hour returns (real numbers, once measured) |
| 0:15-0:45 | One event, deep | Candle chart with a vertical line at the official timestamp (source link); shaded pre-window; signed returns; the 5 biggest pre-hour buyers with Solscan links; "Data by CoinGecko API" |
| 0:45-1:30 | The table | All events sorted by pre-announcement run-up; filter by exchange; median row; "news lag" column (official time vs CoinGecko `/news` posted_at) |
| 1:30-2:10 | Solana moment | Connect wallet (Phantom): "Were you early or late?" marks your own buys of that token on the chart. This reuses the backup's engine and makes Solana use real for judges |
| 2:10-2:40 | Share | One click → PNG card / X post with a link; optional Blink |
| 2:40-3:00 | How it works | CoinGecko endpoints, cache, data refresh, repo link |

Fallback: every event is precomputed into static JSON at build time (`data/events/*.json`), so the demo never calls CoinGecko live. A "replay" toggle animates the candles from the cache. Wallet connect has a sample-wallet button if the RPC fails.

## 5. Product path
- Who keeps using it: traders who chase listings (the Korean "Upbit listing" crowd and CT listing-alert followers), crypto journalists who need a fast "was it priced in?" chart, and research desks (The Tie and Messari publish this by hand).
- Revenue path (after 22 Dec): free public table; paid alerts or an API for new events; an embeddable chart for newsletters (CoinGecko's own listing idea 3 says writers want this).
- First 10 users (named groups, no consent assumed): Solana Compass writers (they already cover Upbit listings onchain), the Superteam Turkey and Superteam Korea communities, the CoinGecko research team (they publish data studies), Upbit-listing Telegram channels, and crypto-Twitter data accounts (e.g. Lookonchain-style posts). **Not verified that any would use it.**

## 6. Score vs judging (honest)
| Criterion | Score /5 | Why |
|---|---|---|
| Usefulness | 3.5 | Clear "was I late?" question; recurring with every listing; but niche (event traders) |
| CoinGecko data at work | 4.5 | Analyst-only `/news` and `trades/range`, minute pool OHLCV, search/coins mapping; the data is the product |
| Execution | 3.5 (planned) | Static site plus a cache is low-risk. Event entry and timestamp checks are manual work |
| Solana integration | 3 | Solana pool trades and buyer wallets, plus wallet connect for "your buys". No program, no payment |
| Design & demo | 4 | One chart with a line at T is instantly readable; shareable card |
| Track lens (original, accurate, shareable) | 4 | Original among 82 repos; accuracy rests on official timestamps; "X% before the announcement" is very shareable |

Chance to win: with ~307 entries, a realistic top-5 chance if the numbers are real and the demo is sharp. It is not a sure thing.

Reasons it could lose:
- K3 fails (too few Solana listing events), so the table looks thin.
- Judges read "who bought before" as an accusation (mitigated by wording and the "not proof" note).
- Solana use is judged light.
- Another entrant ships a stronger listing dashboard; one isn't visible on GitHub, but most submissions are hidden.

## 7. What must be verified before building (CoinGecko access needed)
1. K4: minute OHLCV and `trades/range` for SANC around 2026-11-13 02:31 UTC return data.
2. K2: `/news` lag on ~20 items.
3. K3: a list of ≥20 dated Solana-token listing events (Upbit / Binance / Bybit / OKX / Coinbase / Bithumb).
4. Credits and latency per event (script).

## 8. Backup: Late Score (lighter check)
- Mechanism: the user connects a wallet. CoinGecko `/onchain/networks/solana/wallets/{addr}/trades` (Solana support verified in the changelog) gives their buys. For each buy, it shows where on the token's price path it happened: % of the run-up already done at entry, and whether a listing or news event came before it.
- Collisions: markeljan/longtail "Day in the Trenches" (wallet PnL plus trade-annotated OHLCV candles) is close; fill-truth (fill vs arrival price) is near. Late Score must lead with "before or after the public event", or it collides. In practice it works best as the wallet feature of Priced In (demo scene 1:30), not as a separate project.
- Solana use: strong (wallet connect and wallet reads).
- Risk: the score is sensitive to the time window (critic). Kill test: wallet trades for a sample active Solana wallet return ≥20 buys with timestamps. **Not run: network blocked.**

## 9. Independent review (10 Dec ~12:00 TR) and what changed

**Verdict: change it, don't drop it.** Build a small static Solana listing event study if one verified event works end to end. Frame it as a question ("Did this pool move before or after the notice?"), not as an assumed answer. If historical candles fail → drop the concept. If historical swaps fail → cut the wallet part.

| Review point | Change made |
|---|---|
| Pre-listing ≠ pre-announcement; a pre-notice return alone says little about anticipation | The pitch is now the neutral question. Cards always show equal one-hour windows before and after, and the table includes quiet and negative cases |
| K1 still open: feed detection is observer time; SANC time inferred; CARDS/SKR placeholders | Kept as open. Before building: verify the original publication time on the exchange's own notice, record any edit vs trading-start time, convert to UTC. `events.sample.json` notes already say "placeholder / verify" |
| Selection and survivorship bias | Event list = **all consecutive spot listing notices from one exchange** (Upbit first) in a fixed window, with exclusions listed and a reason for each (not Solana, no pool, no candles) |
| Pool choice | Fixed rule: the Solana pool with the most trades in the 24 h before T (not today's top pool) |
| Wallet attribution: senders can be routers/bots | Wallets are "candidates". Show only after checking recipient and net token gain on Solscan; repeat appearances are shown as a count, not as evidence |
| Differentiation vs NewCoinListings / CryptoListing.ws too weak for a plain dashboard | Card = equal 1 h windows + the official notice link + the named Solana pool + one verified swap signature; include a quiet case |
| Script bugs: `at()` used candle open; base-token default; wrong trades params; no pagination; inclusive range; tx_hash dropped; /news includes guides; /key is account-wide | **All fixed** in `scripts/feasibility.mjs` (completed candles with a 30-min staleness limit, `token=<mint>`, `from`/`to`, `meta.next_cursor`, `[T-1h,T)` filter, `tx_hash` kept, `type=news`, credits labelled account-wide). `node --check` passes. Still **not run: network blocked** |
| Scope: M0-M4 ≈ 28 h; prove data first | Build plan reordered: M1 (data proof on 1 event) comes before any UI; target 3-5 verified events minimum, 10+ if time allows |
| Cut wallet connect, repeat rankings, news lag, replay, filters, Jupiter | Accepted, except **wallet connect, which I keep as the first stretch goal** (after freeze-critical work). Without it, Solana use = onchain pool data + verified swap signatures, which meets the rule but is judged lighter. **Disagreement noted** |

Verify first, once the API is reachable (the reviewer's order):
1. One official timestamp, the canonical mint, and a pool active before the notice.
2. Historical OHLCV coverage at all cutoffs, plus one boundary return checked by hand.
3. Historical trade access with the real key, full pagination, and two Solscan checks (received mint, recipient, time).
