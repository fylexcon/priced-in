# Collision Check: "Priced In" (Solana Hackathon, Dec 2026)

**Idea tested:** For each public market event about a Solana token — mainly an official exchange listing announcement (Binance, Coinbase, Upbit, Bybit, OKX) and secondarily a news article — align the exact public timestamp `T` with price candles, compute signed return before (`-24h` to `T`) vs after (`T` to `+6h`), identify onchain wallets that bought in the hour before `[T-1h, T)`, and output a shareable card per event plus a running table ("how much of the move was priced in before the announcement").

**Date of check:** 2026-12-10

---

## 1. Search Log ("What I Searched -> Hit Count")

> Note: GitHub counts are exact `total_count` values returned by the GitHub REST API (`gh api search/repositories` and `gh api search/code`). Web search counts reflect synthesized grounding results from `search_web` (exact search-engine totals are not exposed by the tool).

| # | Platform / Source | Query | Hit Count / Result |
|---|---|---|---|
| 1 | GitHub (`search/repositories`) | `"listing announcement" price` | **4** repos (incl. `Thanh-Van-2001/binance-listing-runup`, `fxmarty/binance-listing-announcement-price-analysis`, `SyedAliZafar/Crypto-listing-announcements-radar-with-smart-classification`) |
| 2 | GitHub (`search/repositories`) | `"pre-announcement" crypto` | **0** repos |
| 3 | GitHub (`search/repositories`) | `"binance listing" pump` | **1** repo (`BbOldaccount/deltabot`) |
| 4 | GitHub (`search/repositories`) | `"binance listing" detector OR tracker OR monitor` | **73** repos (1st attempt timed out on TLS; succeeded on retry; mostly sniper bots like `duckdegen/apebot`, `CyberPunkMetalHead/new-listings-trading-bot`) |
| 5 | GitHub (`search/repositories`) | `"upbit listing" bot` | **4** repos (Telegram alert / sniper bots) |
| 6 | GitHub (`search/repositories`) | `"front-run" listing crypto` | **0** repos |
| 7 | GitHub (`search/repositories`) | `"priced in" crypto` | **559** repos (noise: general crypto price trackers/ML tutorials; none matching listing event-study mechanism) |
| 8 | GitHub (`search/repositories`) | `"binance listing" "insider" OR "pre-listing" OR "before announcement"` | **73** repos (mostly listing sniper bots) |
| 9 | GitHub (`search/repositories`) | `"listing" "price impact" crypto OR binance OR upbit` | **9** repos (mostly unrelated IDX/hotel/generic MEV repos) |
| 10 | GitHub (`search/repositories`) | `solana "listing" announcement price OR tracker` | **0** repos |
| 11 | GitHub (`search/repositories`) | `"coinbase listing" insider OR "event study"` | **9** repos (prediction/sniper bots like `georgGrankvist/CoinbaseListingSniper`, `brianleect/binance-coinbase-listing-predictor`) |
| 12 | GitHub (`search/repositories`) | `"listing" "event study" crypto` | **0** repos |
| 13 | GitHub (`search/repositories`) | `"binance" "listing" "announcement" "analysis"` | **2** repos (`n-urs/telegram-keyword-BYBIT-API-automated-buy-example`, `fxmarty/binance-listing-announcement-price-analysis`) |
| 14 | GitHub (`search/code`) | `"listing announcement" "candles" OR "ohlcv"` | **49** code files (incl. `Bisonai/datamaxi-python`, `stefanoviana/deepalpha/pump_scanner.py`) |
| 15 | GitHub (`search/code`) | `"pre-announcement" "binance" OR "upbit" OR "coinbase"` | **17** code files (research notes & scanners, e.g. `Shyboy443/paperlab`, `Zikichips/momentum-scanner`) |
| 16 | GitHub (`search/code`) | `"binance listing" "before announcement" OR "pre-listing"` | **1** code file (`mdql-db/mdql/.../cex-listing-announcement-front-run-via-dex.md`) |
| 17 | GitHub (`search/code`) | `"priced in" "announcement" crypto OR solana` | **Failed (HTTP 503)** — GitHub returned `too many shards failed` |
| 18 | GitHub (`search/code`) | `"upbit" "listing" "announcement" "price"` | **2,684** code files (listing monitors & price trackers, e.g. `DrOksusu/v0-grid-transaction-backend`) |
| 19 | GitHub (`search/code`) | `"front-run" "listing" "binance" OR "coinbase" OR "solana"` | **623** code files (mostly MEV/Jito/article archives) |
| 20 | Colosseum Arena (`search_web`) | `site:arena.colosseum.org OR site:colosseum.com/arena "listing" OR "announcement" OR "insider" OR "front-run" OR "priced in"` | **0** relevant matches (5 pages returned: MEV front-run prevention like *Sour Finance*/*RiskClaw*, fair-launch *Ore*, NFT/card marketplaces *JK Index*/*Argus*) |
| 21 | Colosseum (`search_web`) | `site:colosseum.org OR site:arena.colosseum.org "solana" "tracker" OR "analytics" "insider" OR "whale" OR "news" OR "announcement"` | **0** relevant matches |
| 22 | Devpost & DoraHacks (`search_web`) | `site:devpost.com OR site:dorahacks.io "listing announcement" OR "pre-announcement" OR "insider" solana OR crypto price` | **0** relevant matches |
| 23 | Superteam Earn (`search_web`) | `site:earn.superteam.fun "listing" OR "insider" OR "pre-announcement" OR "priced in"` | **0** relevant matches (general bounty/grant pages only) |
| 24 | Product Hunt & Chrome Web Store (`search_web`) | `site:producthunt.com OR site:chromewebstore.google.com "listing" crypto OR binance OR upbit alert OR tracker OR pump` | **4** notable tools surfaced (Coinocular, BitPump, PumpExt, PumpAlert — alert/pump tools, not pre-vs-post "priced in" analyzers) |
| 25 | Product Hunt (`search_web`) | `site:producthunt.com "crypto" "listing" OR "insider" OR "whale" OR "announcement" tracker OR alert` | **3** tools surfaced (Cryptocurrency Alerting, AltNotify, DEX Screener Mobile) |
| 26 | Dune (`search_web`) | `site:dune.com "listing" "binance" OR "upbit" OR "coinbase" "insider" OR "front-run" OR "before announcement" OR "pre-listing"` | **0** dedicated dashboards matched |
| 27 | Web — Listing Trackers (`search_web`) | `"binance listing" OR "upbit listing" "pre-announcement" OR "before announcement" price return OR "priced in" tracker OR tool OR dashboard` | **4** major matches (`CryptoListing.ws`, `NewCoinListings.com`, Apify listing monitors, Kaiko/Blockworks) |
| 28 | Web — Onchain Sleuthing (`search_web`) | `"before announcement" OR "prior to announcement" OR "insider" "binance listing" OR "upbit listing" OR "coinbase listing" lookonchain OR arkham OR bubblemaps OR dune` | Confirmed ad-hoc/manual coverage via Lookonchain, Arkham, Bubblemaps |
| 29 | Web — Research & Effects (`search_web`) | `"listing effect" OR "pre-announcement" crypto "Kaiko" OR "The Tie" OR "Messari" OR "Coinbase Effect" OR "Binance Effect" study OR dashboard` | Static studies/institutional terminals (Messari, Kaiko, The Tie) |
| 30 | Web — News & Alert Services (`search_web`) | `"Tree News" OR "Formula News" OR "ListingSpy" OR "cryptocurrencyalerting" listing announcement price chart OR return` | Confirmed Tree News, ListingSpy, Cryptocurrency Alerting, CryptoListing.ws |
| 31 | Web — Insider Event Studies (`search_web`) | `"insider" "binance listing" OR "coinbase listing" OR "upbit listing" tracker OR dashboard OR tool OR "event study"` | Surfaced **Solidus Labs HALO** + academic event studies |
| 32 | Web — Solidus Labs (`search_web`) | `"Solidus Labs" "insider trading" "listing" "DEX" OR "HALO" OR "pre-announcement"` | Confirmed HALO DEX-Based Insider Trading Detection (56% ERC-20 listing figure) |
| 33 | Web — Academic Studies (`search_web`) | `"insider trading" "exchange listing" "study" OR "paper" "before announcement" crypto OR binance OR coinbase OR upbit` | Surfaced UTS study (Felez-Vinas, Johnson, Putniņš — 146 Coinbase listings) |
| 34 | Web — DataMaxi+ (`search_web`) | `"DataMaxi+" OR "datamaxiplus.com" listing announcement price OR API OR dashboard` | Confirmed DataMaxi+ WebSocket listing feed & market terminal |
| 35 | Web — Shareable Card / Table (`search_web`) | `"shareable card" OR "leaderboard" OR "table" "listing announcement" OR "pre-announcement" OR "priced in" crypto OR solana` | **0** direct product matches |

---

## 2. Nearest 9 Matches (Top 6 Read in Full)

### 1. CryptoListing.ws *(read homepage, `/latest-listings/listings/`, and event page `/listings/upbit-spot-listing-iotx-2026-12-09/` in full)*
- **Link:** https://cryptolisting.ws (table: https://cryptolisting.ws/latest-listings/listings/, sample event card: https://cryptolisting.ws/listings/upbit-spot-listing-iotx-2026-12-09/)
- **What it actually computes:** Ultra-low-latency WebSocket listing feed (Binance, Upbit, Bithumb, Robinhood; 200–750 USDT/mo per exchange) **plus** a public archive of 235+ listing announcements since April 2026. The running table logs `Exchange | Ticker | Type | Detection Timestamp (µs UTC) | Peak (24 h) | Time to peak`. Each event has a dedicated page with an interactive **"Price around the detection"** chart (`500 ms`, `10 s`, `5 min`, `1 h`, `4 h`, `12 h`, `24 h`) and a **"Share this chart — Ready-made image for X and Telegram, with the exact timing to the microsecond"** export.
- **How it differs from "Priced In":** Built to sell millisecond bot feeds, so it emphasizes *post-detection peak* and execution speed rather than quantifying a symmetric **pre-announcement (`-24h to T`) vs post-announcement (`T to +6h`) "how much was priced in"** ratio. Covers only 4 CEXs (no Coinbase, Bybit, OKX), no news articles, not Solana-focused, and **no onchain wallet buyer attribution** in the hour before `T`.

### 2. NewCoinListings.com *(read homepage, `/listing-effect`, `/what-if`, and `/coin/iotx` in full)*
- **Link:** https://newcoinlistings.com (stats: https://newcoinlistings.com/listing-effect, backtester: https://newcoinlistings.com/what-if)
- **What it actually computes:** Live tracker + Chrome extension covering 14 exchanges (including Binance, Coinbase, Upbit, Bybit, OKX). Maintains a running table of recent listings/delistings with exact announcement timestamp and **post-announcement** 1-minute-candle returns at `5 min`, `1 h`, `24 h`, `7 days`, `30 days`, `90 days`, plus `Best in 1 h`. `/listing-effect` aggregates 2-year medians per exchange (e.g., Upbit KRW: `+23.6%` at 5m, `+27.6%` at 1h; Binance spot: `+9.9%` at 1h, `-4.7%` at 7d). `/what-if` simulates buying at announcement or 5m after.
- **How it differs from "Priced In":** Strictly **post-announcement (`T` forward)** — it does **not** measure pre-announcement run-up (`-24h to T`) or compute what fraction of the move was already priced in before `T`. No shareable per-event image card, no news articles, not Solana-specific, and **no onchain pre-announcement wallet tracking**.

### 3. `Thanh-Van-2001/binance-listing-runup` *(read `README.md` and `PLAN.md` in full)*
- **Link:** https://github.com/Thanh-Van-2001/binance-listing-runup
- **What it actually computes:** Pre-registered academic event study (Nov 2026) directly testing whether coins Binance is about to list rise **before** the public announcement. Aligns Binance catalog-48 `releaseDate` (ms UTC) with Gate.io hourly (and 4h) OHLCV candles and computes momentum-matched abnormal returns and abnormal volume over **pre-announcement `[-24h, 0)` and `[-4h, 0)`** vs **post-announcement `[0, +24h)`**.
- **How it differs from "Priced In":** Closest *mathematical* match to the pre-vs-post mechanism, but it is a static research repository / LaTeX manuscript (Binance announcements + Gate.io CEX candles only). No live web app, no shareable cards, no running public table, no Solana DEX candles or news events, and **no onchain wallet attribution**.

### 4. `fxmarty/binance-listing-announcement-price-analysis` *(read `README.md` and full repo file tree)*
- **Link:** https://github.com/fxmarty/binance-listing-announcement-price-analysis
- **What it actually computes:** Python scripts (2021) that scrape Binance listing announcements, map timestamps to Ethereum block numbers, fetch 1m/5m/15m candles from other CEXs (KuCoin, Gate, OKEx, Poloniex) and Uniswap v2, and output static candlestick `.png` charts around each listing announcement.
- **How it differs from "Priced In":** Archival one-off scripts focused on post-announcement price evolution on Ethereum/CEXs. No live tracker, no running "priced in" ratio table, no shareable event card UI, no Solana support, and no pre-announcement buyer wallet list.

### 5. `SyedAliZafar/Crypto-listing-announcements-radar-with-smart-classification` *(read `README.md` in full)*
- **Link:** https://github.com/SyedAliZafar/Crypto-listing-announcements-radar-with-smart-classification
- **What it actually computes:** Local-first FastAPI/SQLite monitor polling Binance, Bybit, OKX, etc. for listing announcements, classifying them with rules/AI, enriching with DEX contract/price data ("Buyable now"), and sending Telegram alerts + a local dashboard.
- **How it differs from "Priced In":** Pure real-time reaction/alert tool (its README explicitly disclaims any pre-announcement analysis). Does not align candles to compute `-24h to T` vs `T to +6h` returns, does not generate shareable event cards, and does not trace pre-announcement buyer wallets.

### 6. ListingSpy.net *(read homepage in full)*
- **Link:** https://listingspy.net
- **What it actually computes:** Live feed of newly tradable spot and perp pairs across 50+ CEXs/DEXs with contract-first canonical token identity matching (to filter duplicate-ticker scams) and Telegram alerts.
- **How it differs from "Priced In":** Tracks tradable market launches rather than pre- vs post-announcement price paths. No return-before-vs-after table, no shareable event cards, no news events, and no onchain pre-announcement buyer attribution.

### 7. Solidus Labs — HALO (DEX-Based Insider Trading Detection) *(via web search; direct press-release URL returned 404)*
- **Link:** https://www.soliduslabs.com
- **What it actually computes:** Enterprise compliance surveillance module that correlates DEX swap/trade data against a programmatic database of CEX listing announcements to flag suspected insider wallets and "serial insiders" buying before announcements (publicly cited as finding insider trading ahead of ~56% of ERC-20 CEX listings).
- **How it differs from "Priced In":** Closed B2B institutional compliance product (ERC-20 focused), not a public Solana web app; no public running "priced in" table, no shareable event cards, and not designed for retail/community event transparency or news-article alignment.

### 8. UTS Academic Study — *"Insider Trading in Cryptocurrency Markets"* (Felez-Vinas, Johnson, Putniņš) *(via web search)*
- **Link:** https://www.uts.edu.au (referenced via UTS / Decrypt / CoinGeek coverage)
- **What it actually computes:** Event study of 146 Coinbase listing announcements (2018–2022) aligned with pre-announcement Uniswap DEX price/volume run-ups, estimating insider trading in 10–25% of listings.
- **How it differs from "Priced In":** Static academic paper (Coinbase + Ethereum DEXs only), not a live product, no Solana coverage, no running table, no shareable cards.

### 9. Lookonchain / Bubblemaps / Arkham Intelligence *(via web search)*
- **Links:** https://arkm.com, https://bubblemaps.io, Lookonchain on X
- **What they actually compute:** Ad-hoc onchain sleuthing — Lookonchain manually posts X threads highlighting fresh wallets that bought before a Binance/Upbit listing; Bubblemaps visualizes bundled/insider holder clusters; Arkham labels entity wallets and fund flows.
- **How they differ from "Priced In":** Manual/ad-hoc investigations or general wallet-cluster explorers — none provide an automated, timestamp-aligned `-24h to T` vs `T to +6h` price-path comparison paired with an automated `[T-1h, T)` Solana buyer list, shareable event card, and running "priced in" scoreboard.

*(Also noted: **DataMaxi+** (`https://datamaxiplus.com`), **Tree News** (`https://tree.news`), and **Cryptocurrency Alerting** (`https://cryptocurrencyalerting.com`) provide real-time listing/news alert feeds and APIs, not pre-vs-post "priced in" attribution cards.)*

---

## 3. Verdict

**Partly.**

- **Already done (and very well):**
  - **Event timestamp vs price path + shareable card + running table:** `CryptoListing.ws` already ships a live running table of listing announcements (microsecond timestamps, 235+ events since Apr 2026) and per-event pages with an interactive price chart around `T` and a one-click **"Share this chart" image for X/Telegram**.
  - **Multi-exchange running table of post-announcement returns:** `NewCoinListings.com` already tracks 14 exchanges (including Binance, Coinbase, Upbit, Bybit, OKX) with a live table of `5m / 1h / 24h / 7d` post-announcement returns and exchange medians.
  - **Pre-announcement (`-24h to T`) vs post-announcement (`T to +24h`) math:** `Thanh-Van-2001/binance-listing-runup` already implements the exact event-study return calculation on Binance announcements + Gate.io candles (as an academic repo).
  - **DEX insider wallet detection before CEX listings:** `Solidus Labs HALO` already does this as a closed enterprise compliance tool (ERC-20), and Lookonchain does it manually on X.

- **Not yet done (the open wedge for a Solana hackathon):**
  - **No public tool** combines **(1) explicit pre-announcement (`-24h to T`) vs post-announcement (`T to +6h`) "how much was priced in %" scoring**, **(2) automated Solana onchain wallet attribution** surfacing who bought on Solana DEXs in `[T-1h, T)` (and whether the same wallets recur across events), and **(3) a Solana-native public running table + shareable receipt card** covering both CEX listings and major news articles.
  - **Hackathon positioning takeaway:** Do *not* pitch this as "a listing announcement price tracker with shareable charts" — `CryptoListing.ws` and `NewCoinListings.com` already own that. Pitch and build around the **two unbuilt halves**: the **Pre-vs-Post "Priced-In %" Score** and **Automated Solana Pre-Announcement Buyer Attribution (including repeat-insider wallet tracking)**.

---

## 4. Failed / Restricted Sources

| Source | Failure Mode | Handling |
|---|---|---|
| GitHub Code Search: `"priced in" "announcement" crypto OR solana` | **HTTP 503** (`too many shards failed`) | Logged above; covered via repo search + other code queries. |
| GitHub Repo Search: `"binance listing" detector OR tracker OR monitor` (1st attempt) | **TLS handshake timeout** (`net/http`) | Retried in batch 2; succeeded (`73` hits). |
| `https://www.soliduslabs.com/press-releases/...` & `/reports/dex-insider-trading` | **HTTP 404** (slug moved/changed) | Relied on `search_web` grounding summaries citing Solidus Labs & BusinessWire. |
| `https://arena.colosseum.org` | **HTTP 308 -> redirects to `https://colosseum.com/signup`** (auth-gated portal) | Relied on `search_web` (`site:arena.colosseum.org OR site:colosseum.com/arena`). |
| `https://earn.superteam.fun` | **HTTP 308 -> redirects to `https://superteam.fun/earn/`** | Relied on `search_web` (`site:earn.superteam.fun`). |
| Devpost, DoraHacks, Product Hunt, Chrome Web Store, Dune | Not scraped directly; queried via `search_web` | Grounding summaries returned no direct collisions; exact total hit counts not exposed by `search_web`. |
