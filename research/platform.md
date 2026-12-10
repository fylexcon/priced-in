# Platform Research: CoinGecko API & Solana Stack for Analytics

> Prepared for the **Analytics, Data & Media** track of **Long Tail: a CoinGecko API Hackathon on Solana** (CoinGecko API x Superteam, Dec 1–15, 2026) ([Superteam Hackathon Page](https://superteam.fun/earn/hackathon/long-tail)).
> Budget: $0 (with complimentary CoinGecko Analyst plan).
> Verification date: December 10, 2026. Claims not directly verified from a fetched primary source are explicitly marked **not verified**.

---

## Part A — CoinGecko API

### 1. Endpoint Families Relevant to Analytics

All paid Pro API requests use base URL `https://pro-api.coingecko.com/api/v3/` with header `x-cg-pro-api-key` ([Pro API Authentication](https://docs.coingecko.com/reference/authentication.md)); Demo API requests use `https://api.coingecko.com/api/v3/` with `x-cg-demo-api-key` ([Errors & Rate Limits](https://docs.coingecko.com/docs/errors-and-rate-limits.md)). Plan tiers below are verified against [Pro API Endpoint Overview](https://docs.coingecko.com/reference/endpoint-overview.md) and [Demo API Endpoint Overview](https://docs.coingecko.com/demo/reference/endpoint-overview.md):
- **Demo+**: Available on Demo (free) and all paid plans (Basic, Analyst, Lite, Pro, Enterprise).
- **Basic+**: Available on Basic and all higher paid plans (including Analyst).
- **Analyst+**: Available on Analyst, Lite, Pro, and Enterprise plans.
- **Enterprise**: Exclusively Enterprise (NOT available on our Analyst plan).

*Note on Refresh Frequency*: CoinGecko's Mintlify `.md` exports omit the JS-rendered `CacheFrequency` badge values, so refresh frequencies below are cited directly from [CoinGecko Changelog](https://docs.coingecko.com/changelog.md) where documented, and marked **not verified** otherwise.

#### 1.1 Onchain DEX / GeckoTerminal Endpoints

| Family | Exact Path | Plan Tier | Refresh Frequency (Paid API) | Source |
| --- | --- | --- | --- | --- |
| Networks & DEXes | `/onchain/networks` | Demo+ | not verified | [Networks List](https://docs.coingecko.com/reference/networks-list.md) |
| Networks & DEXes | `/onchain/networks/{network}/dexes` | Demo+ | not verified | [DEXs List](https://docs.coingecko.com/reference/dexes-list.md) |
| Pools | `/onchain/networks/{network}/pools` | Demo+ | 30s edge cache | [Top Pools by Network](https://docs.coingecko.com/reference/top-pools-network.md), [Changelog](https://docs.coingecko.com/changelog.md) |
| Pools | `/onchain/networks/{network}/dexes/{dex}/pools` | Demo+ | 30s edge cache | [Top Pools by DEX](https://docs.coingecko.com/reference/top-pools-dex.md), [Changelog](https://docs.coingecko.com/changelog.md) |
| Pools | `/onchain/networks/{network}/pools/{address}` | Demo+ | 10s edge cache | [Pool by Address](https://docs.coingecko.com/reference/pool-address.md), [Changelog](https://docs.coingecko.com/changelog.md) |
| Pools | `/onchain/networks/{network}/pools/multi/{addresses}` | Demo+ | 10s edge cache | [Multi Pools](https://docs.coingecko.com/reference/pools-addresses.md), [Changelog](https://docs.coingecko.com/changelog.md) |
| Pools | `/onchain/networks/{network}/pools/{pool_address}/info` | Demo+ | not verified | [Pool Tokens Info](https://docs.coingecko.com/reference/pool-token-info-contract-address.md) |
| Pools | `/onchain/networks/{network}/tokens/{token_address}/pools` | Demo+ | 30s edge cache | [Top Pools by Token](https://docs.coingecko.com/reference/top-pools-contract-address.md), [Changelog](https://docs.coingecko.com/changelog.md) |
| New Pools | `/onchain/networks/new_pools` | Demo+ | 30s edge cache | [New Pools List](https://docs.coingecko.com/reference/latest-pools-list.md), [Changelog](https://docs.coingecko.com/changelog.md) |
| New Pools | `/onchain/networks/{network}/new_pools` | Demo+ | 30s edge cache | [New Pools by Network](https://docs.coingecko.com/reference/latest-pools-network.md), [Changelog](https://docs.coingecko.com/changelog.md) |
| Trending Pools | `/onchain/networks/trending_pools` | Demo+ | 30s edge cache | [Trending Pools List](https://docs.coingecko.com/reference/trending-pools-list.md), [Changelog](https://docs.coingecko.com/changelog.md) |
| Trending Pools | `/onchain/networks/{network}/trending_pools` | Demo+ | 30s edge cache | [Trending Pools by Network](https://docs.coingecko.com/reference/trending-pools-network.md), [Changelog](https://docs.coingecko.com/changelog.md) |
| Trending Pools | `/onchain/pools/trending_search` | Analyst+ | not verified | [Trending Search Pools](https://docs.coingecko.com/reference/trending-search-pools.md) |
| Megafilter (Pools) | `/onchain/pools/megafilter` | Analyst+ | 30s edge cache | [Megafilter for Pools](https://docs.coingecko.com/reference/pools-megafilter.md), [Changelog](https://docs.coingecko.com/changelog.md) |
| Pool & Token OHLCV | `/onchain/networks/{network}/pools/{pool_address}/ohlcv/{timeframe}` | Demo+ | 10s edge cache | [Pool OHLCV](https://docs.coingecko.com/reference/pool-ohlcv-contract-address.md), [Changelog](https://docs.coingecko.com/changelog.md) |
| Pool & Token OHLCV | `/onchain/networks/{network}/tokens/{token_address}/ohlcv/{timeframe}` | Analyst+ | 10s edge cache | [Token OHLCV](https://docs.coingecko.com/reference/token-ohlcv-token-address.md), [Changelog](https://docs.coingecko.com/changelog.md) |
| Trades & Liquidity | `/onchain/networks/{network}/pools/{pool_address}/trades` | Demo+ | 0s (no cache; real-time origin) | [Trades by Pool](https://docs.coingecko.com/reference/pool-trades-contract-address.md), [Changelog](https://docs.coingecko.com/changelog.md) |
| Trades & Liquidity | `/onchain/networks/{network}/pools/{pool_address}/trades/range` | Analyst+ | not verified | [Pool Trades Range](https://docs.coingecko.com/reference/pool-trades-contract-address-range.md) |
| Trades & Liquidity | `/onchain/networks/{network}/pools/{pool_address}/liquidity_events` | Analyst+ | not verified | [Pool Liquidity Events](https://docs.coingecko.com/reference/pool-liquidity-events-contract-address.md) |
| Trades & Liquidity | `/onchain/networks/{network}/tokens/{token_address}/trades` | Analyst+ | 0s (no cache; real-time origin) | [Trades by Token](https://docs.coingecko.com/reference/token-trades-contract-address.md), [Changelog](https://docs.coingecko.com/changelog.md) |
| Trades & Liquidity | `/onchain/networks/{network}/tokens/{token_address}/trades/range` | Analyst+ | not verified | [Token Trades Range](https://docs.coingecko.com/reference/token-trades-contract-address-range.md) |
| Token Info & Price | `/onchain/simple/networks/{network}/token_price/{addresses}` | Demo+ | 0s (no cache; real-time origin) | [Onchain Token Price](https://docs.coingecko.com/reference/onchain-simple-price.md), [Changelog](https://docs.coingecko.com/changelog.md) |
| Token Info & Price | `/onchain/simple/token_price/multi` | Enterprise | not verified | [Multi-Network Price](https://docs.coingecko.com/reference/onchain-simple-price-multi.md) |
| Token Info & Price | `/onchain/networks/{network}/tokens/{address}` | Demo+ | 10s edge cache | [Token Data](https://docs.coingecko.com/reference/token-data-contract-address.md), [Changelog](https://docs.coingecko.com/changelog.md) |
| Token Info & Price | `/onchain/networks/{network}/tokens/multi/{addresses}` | Demo+ | 10s edge cache | [Tokens Data Multi](https://docs.coingecko.com/reference/tokens-data-contract-addresses.md), [Changelog](https://docs.coingecko.com/changelog.md) |
| Token Info & Price | `/onchain/tokens/multi` | Enterprise | not verified | [Cross-Network Tokens](https://docs.coingecko.com/reference/tokens-data-contract-addresses-multi.md) |
| Token Info & Price | `/onchain/networks/{network}/tokens/{address}/info` | Demo+ | not verified | [Token Info](https://docs.coingecko.com/reference/token-info-contract-address.md) |
| Token Info & Price | `/onchain/tokens/info_recently_updated` | Demo+ | 30s edge cache | [Recently Updated Tokens](https://docs.coingecko.com/reference/tokens-info-recent-updated.md), [Changelog](https://docs.coingecko.com/changelog.md) |
| Holders & Top Traders | `/onchain/networks/{network}/tokens/{address}/top_holders` | Analyst+ | not verified | [Top Token Holders](https://docs.coingecko.com/reference/top-token-holders-token-address.md) |
| Holders & Top Traders | `/onchain/networks/{network}/tokens/{token_address}/holders_chart` | Analyst+ | not verified | [Holders Chart](https://docs.coingecko.com/reference/token-holders-chart-token-address.md) |
| Holders & Top Traders | `/onchain/networks/{network}/tokens/{token_address}/top_traders` | Analyst+ | not verified | [Top Token Traders](https://docs.coingecko.com/reference/top-token-traders-token-address.md) |
| Onchain Wallets | `/onchain/wallets/{address}/balances` | Analyst+ | not verified | [Wallet Balances](https://docs.coingecko.com/reference/wallet-token-balances.md) |
| Onchain Wallets | `/onchain/networks/{network}/wallets/{address}/transfers` | Analyst+ | not verified | [Wallet Transfers](https://docs.coingecko.com/reference/wallet-token-transfers.md) |
| Onchain Wallets | `/onchain/networks/{network}/wallets/{address}/trades` | Analyst+ | not verified | [Wallet Trades](https://docs.coingecko.com/reference/wallet-trades.md) |
| Onchain Wallets | `/onchain/wallets/{address}/pnl` | Analyst+ | not verified | [Wallet PnL](https://docs.coingecko.com/reference/wallet-pnl.md) |
| Onchain Categories | `/onchain/categories` | Analyst+ | not verified | [Onchain Categories](https://docs.coingecko.com/reference/categories-list.md) |
| Onchain Categories | `/onchain/categories/{category_id}/pools` | Analyst+ | 30s edge cache | [Pools by Category](https://docs.coingecko.com/reference/pools-category.md), [Changelog](https://docs.coingecko.com/changelog.md) |

#### 1.2 Core Market, RWA/xStocks, Exchanges, Derivatives, Treasuries, Historical, Global, NFTs & Search

| Family | Exact Path | Plan Tier | Refresh Frequency | Source |
| --- | --- | --- | --- | --- |
| Coin Categories | `/coins/categories/list`, `/coins/categories` | Demo+ | not verified | [Categories Overview](https://docs.coingecko.com/reference/categories-overview.md) |
| Coins Screening | `/coins/markets`, `/coins/{id}`, `/coins/{id}/contract/{contract_address}` | Demo+ | not verified | [Coins Overview](https://docs.coingecko.com/reference/coins-overview.md) |
| Coins Screening | `/coins/list/new`, `/coins/top_gainers_losers`, `/coins/megafilter`, `/coins/{id}/supply_breakdown` | Analyst+ | not verified | [Endpoint Overview](https://docs.coingecko.com/reference/endpoint-overview.md) |
| RWA / Tokenized Stocks (xStocks) | `/rwas/list`, `/rwas/markets`, `/rwas/{id}`, `/rwas/issuers/list`, `/rwas/issuers/{id}` | Demo+ | not verified | [RWA Overview](https://docs.coingecko.com/reference/rwa-overview.md), [Changelog](https://docs.coingecko.com/changelog.md) |
| RWA / Tokenized Stocks (xStocks) | `/rwas/{id}/tickers`, `/rwas/{id}/market_chart` | Basic+ | not verified | [Endpoint Overview](https://docs.coingecko.com/reference/endpoint-overview.md), [Changelog](https://docs.coingecko.com/changelog.md) |
| Exchanges & Tickers | `/exchanges`, `/exchanges/list`, `/exchanges/{id}`, `/exchanges/{id}/tickers`, `/exchanges/{id}/volume_chart`, `/coins/{id}/tickers` | Demo+ | not verified | [Exchanges Overview](https://docs.coingecko.com/reference/exchanges-overview.md) |
| Exchanges & Tickers | `/exchanges/{id}/volume_chart/range` | Analyst+ | not verified | [Exchange Volume Range](https://docs.coingecko.com/reference/exchanges-id-volume-chart-range.md) |
| Derivatives | `/derivatives`, `/derivatives/exchanges`, `/derivatives/exchanges/{id}`, `/derivatives/exchanges/list`, `/derivatives/underlyings/list` | Demo+ | not verified | [Derivatives Overview](https://docs.coingecko.com/reference/derivatives-overview.md) |
| Derivatives | `/derivatives/underlyings` | Analyst+ | not verified | [Derivatives Underlyings](https://docs.coingecko.com/reference/derivatives-underlyings.md) |
| Public Treasuries | `/entities/list`, `/{entity}/public_treasury/{coin_id}`, `/public_treasury/{entity_id}`, `/public_treasury/{entity_id}/{coin_id}/holding_chart`, `/public_treasury/{entity_id}/transaction_history` | Demo+ | not verified | [Public Treasury Overview](https://docs.coingecko.com/reference/public-treasury-overview.md) |
| Historical / Market Chart | `/coins/{id}/history`, `/coins/{id}/market_chart`, `/coins/{id}/market_chart/range`, `/coins/{id}/contract/{contract_address}/market_chart`, `/coins/{id}/contract/{contract_address}/market_chart/range` | Demo+ (Basic capped at 2y; Analyst+ full history; `interval=1m` capped at 1d from June 1, 2026) | not verified | [Market Chart](https://docs.coingecko.com/reference/coins-id-market-chart.md), [Changelog](https://docs.coingecko.com/changelog.md) |
| Historical Supply Charts | `/coins/{id}/circulating_supply_chart`, `/circulating_supply_chart/range`, `/total_supply_chart`, `/total_supply_chart/range` | Enterprise | not verified | [Endpoint Overview](https://docs.coingecko.com/reference/endpoint-overview.md) |
| OHLC | `/coins/{id}/ohlc` | Demo+ | not verified | [Coin OHLC](https://docs.coingecko.com/reference/coins-id-ohlc.md) |
| OHLC | `/coins/{id}/ohlc/range` | Analyst+ | not verified | [Coin OHLC Range](https://docs.coingecko.com/reference/coins-id-ohlc-range.md) |
| Global & DeFi | `/global`, `/global/decentralized_finance_defi` | Demo+ | not verified | [Global Overview](https://docs.coingecko.com/reference/global-overview.md) |
| Global & DeFi | `/global/market_cap_chart`, `/global/fear_and_greed_chart` | Analyst+ | not verified | [Endpoint Overview](https://docs.coingecko.com/reference/endpoint-overview.md) |
| NFTs | `/nfts/list`, `/nfts/{id}`, `/nfts/{asset_platform_id}/contract/{contract_address}` | Demo+ | not verified | [NFTs Overview](https://docs.coingecko.com/reference/nfts-overview.md) |
| NFTs | `/nfts/markets`, `/nfts/{id}/market_chart`, `/nfts/{asset_platform_id}/contract/{contract_address}/market_chart`, `/nfts/{id}/tickers` | Analyst+ | not verified | [Endpoint Overview](https://docs.coingecko.com/reference/endpoint-overview.md) |
| Search & Trending | `/search`, `/search/trending`, `/onchain/search/pools` | Demo+ | 30s edge cache (`/onchain/search/pools`); others not verified | [Search](https://docs.coingecko.com/reference/search-data.md), [Trending](https://docs.coingecko.com/reference/trending-search.md), [Changelog](https://docs.coingecko.com/changelog.md) |
| News & Insights | `/news`, `/insights` | Analyst+ | not verified | [News](https://docs.coingecko.com/reference/news.md), [Insights](https://docs.coingecko.com/reference/insights.md) |

#### 1.3 Notable New Endpoints & Features from 2025–2026 Changelog

All verified from [CoinGecko Changelog](https://docs.coingecko.com/changelog.md):
- **Dec 7, 2026**: New webhook events `cg.news.published` and `cg.insight.published`.
- **Dec 6, 2026**: New WebSocket channel `OnchainNewToken` (G4) streaming new onchain tokens & launchpad graduations; new `unique_traders` field in pool `transactions` (`m5` to `h24`).
- **Dec 1, 2026**: **Solana support** added to `/onchain/wallets/{address}/balances` and `/onchain/networks/{network}/wallets/{address}/transfers` (joining existing Solana support on wallet `pnl` and `trades`); new `/coins/megafilter` endpoint (Analyst+).
- **Nov 13–20, 2026**: New `/derivatives/underlyings` and `/derivatives/underlyings/list`; `rwa_ids` filter on `/derivatives`; FIGI identifiers for public treasury entities; non-tokenized RWA support (`include_non_tokenized=true`); RWAs in `/search`; `OnchainPoolStats` WebSocket channel.
- **Oct 6–28, 2026**: `/global/fear_and_greed_chart`; `/onchain/networks/{network}/pools/{pool_address}/liquidity_events`; anomalous trades flag on trades endpoints; quote-token filters on `/onchain/pools/megafilter`; `/insights` opened to Analyst+.
- **Sept 7–23, 2026**: Wallet endpoints (`/onchain/wallets/{address}/balances`, `/pnl`, `/transfers`, `/trades`); `/trades/range` for pools and tokens; `interval=1m` on market chart endpoints (1-day window, data from June 1, 2026); multi-network `/onchain/simple/token_price/multi` and `/onchain/tokens/multi` (Enterprise).
- **Aug 27, 2026**: RWA endpoint suite (`/rwas/*`, `/rwas/issuers/*`).
- **May–June 2026**: `/coins/{id}/supply_breakdown`, `/insights`, developer address & holding percentage in token info, holder count & top-10 holder filters in pool megafilter, Webhooks launch, Demo RPM raised 30→100 and Basic 250→300.
- **2025**: `/onchain/pools/megafilter` (Feb 2025), `/top_holders` (Mar 2025), `/holders_chart` and `/tokens/{token_address}/ohlcv` (Jun 2025), Pump.fun/launchpad & honeypot data (Aug 2025), WebSocket opened to self-serve plans (Oct 2025), cache removed (0s) for key onchain price/trades endpoints (Nov 2025), public treasury holding chart & transaction history (Nov 2025), `/top_traders` (Dec 2025).

---

### 2. Analyst Plan Limits

*Direct fetch note*: `https://www.coingecko.com/en/api/pricing` returned HTTP `403 Forbidden` during automated fetch, so the exact pricing table could not be scraped directly from that URL. Below separates directly verified doc claims from search-indexed pricing figures:

- **Pricing page link**: [CoinGecko API Pricing](https://www.coingecko.com/en/api/pricing) (direct fetch failed with HTTP 403).
- **Rate limit per minute**: Reported in search-indexed pricing summaries as **500 calls/min** (not directly verified from `pricing` HTML due to 403; for comparison, [Changelog May 17, 2026](https://docs.coingecko.com/changelog.md) directly confirms Demo = 100 RPM and Basic = 300 RPM).
- **Monthly call credits**: Reported in search-indexed pricing summaries as **500,000 call credits/month** at $129/month (not directly verified from `pricing` HTML due to 403).
- **How credits are counted per call** (directly verified from [Pro API Authentication](https://docs.coingecko.com/reference/authentication.md)):
  - **1 successful request (HTTP `200`) = 1 credit** deducted from monthly quota.
  - **Failed requests (`4xx`, `5xx`) do NOT consume monthly credits**, but **all requests (including errors) count toward the per-minute rate limit** ([Errors & Rate Limits](https://docs.coingecko.com/docs/errors-and-rate-limits.md)).
  - Monitor remaining credits via `GET /key` ([API Usage](https://docs.coingecko.com/reference/api-usage.md)).
  - *Gotcha on zero-cache onchain endpoints*: [Changelog Nov 14, 2025](https://docs.coingecko.com/changelog.md) warns that requests hitting the origin server on zero-cache endpoints may use additional credits and recommends a ≥10s polling interval.
- **History depth**: [Coin Historical Chart Data](https://docs.coingecko.com/reference/coins-id-market-chart.md) directly verifies that **Basic plan is restricted to the past 2 years**, whereas **Analyst plan & above unlocks the full historical range** (search-indexed pricing summaries cite 11+ years / back to 2013; exact start year per coin varies).

---

### 3. CoinGecko MCP Server, Agent Skill & Builder Kit Recipes

- **CoinGecko MCP Server** ([MCP Docs](https://docs.coingecko.com/ai-integration/mcp-server.md)):
  - Remote Free (Keyless): `https://mcp.api.coingecko.com/mcp` (shared rate limits; supports `/mcp` Streamable HTTP and `/sse`).
  - Remote Paid (API key): `https://mcp.pro-api.coingecko.com/mcp`.
  - Local npm package: [`@coingecko/coingecko-mcp`](https://www.npmjs.com/package/@coingecko/coingecko-mcp) ([GitHub source](https://github.com/coingecko/coingecko-typescript/tree/main/packages/mcp-server)).
  - Companion **Docs MCP Server**: `https://docs.coingecko.com/mcp` ([Docs MCP](https://docs.coingecko.com/ai-integration/docs-mcp.md)).
- **CoinGecko Agent SKILL** ([Agent Skill Docs](https://docs.coingecko.com/ai-integration/agent-skill.md), [GitHub `coingecko/skills`](https://github.com/coingecko/skills)):
  - An installable `SKILL.md` package teaching Claude Code, Gemini CLI, Codex CLI, and Claude Web live CoinGecko API patterns (`npx skills add coingecko/skills -g -y`).
- **Long Tail Builder Kit & Disqualified Template Recipes**:
  - Hackathon rules state that submitting a template, starter, or Builder Kit recipe with a new skin and little else is **not eligible for prizes** ([Superteam Long Tail](https://superteam.fun/earn/hackathon/long-tail)).
  - *Verification note*: The Superteam page is a client-rendered SPA and did not expose the `here.now` Builder Kit URL in raw HTML; the 4 official Builder Kit recipes below were identified from search-indexed Builder Kit (`here.now`) and hackathon summaries:
    1. **Tokenized stocks on Solana** *(Analytics, Data & Media recipe)* — compares tokenized stock & gold issuers side-by-side (e.g., `/rwas/issuers/list`, `/coins/nvidia-xstock/market_chart`, hourly charts overlaid with NYSE market hours). **Do NOT copy or reskin this.**
    2. **Screener with a decision log** *(Trading & Financial Markets recipe)* — screens Solana tokens & tokenized stocks by liquidity, volume, GT score, mint/freeze authority, and holder concentration with Buy/Watch/Avoid logging.
    3. **24/7 market agent** *(AI Agents recipe)* — LLM tool-use loop querying live CoinGecko endpoints and wallet states.
    4. **Wallet interface** *(Consumer Apps recipe)* — Phantom/address portfolio tracker showing balances, token PnL, safety flags, and tokenized stock allocations.

---

### 4. Ten Strange or Underused CoinGecko Data Points

| # | Data Point & What It Is | Exact Endpoint & Doc Link | Past Public Project Found? |
| --- | --- | --- | --- |
| 1 | **Historical holder-count time series** for any onchain token (tracks adoption velocity vs. price divergence) | `GET /onchain/networks/{network}/tokens/{token_address}/holders_chart` ([Docs](https://docs.coingecko.com/reference/token-holders-chart-token-address.md)) | none found |
| 2 | **Top traders per token with realized/unrealized PnL & remaining token balance** (supports `token_balance_desc` sort; tokens created after Sept 1, 2023) | `GET /onchain/networks/{network}/tokens/{token_address}/top_traders` ([Docs](https://docs.coingecko.com/reference/top-token-traders-token-address.md)) | none found |
| 3 | **Pool-level add/remove liquidity events** (detects silent LP pulls / mercenary liquidity before price collapses; launched Oct 16, 2026) | `GET /onchain/networks/{network}/pools/{pool_address}/liquidity_events` ([Docs](https://docs.coingecko.com/reference/pool-liquidity-events-contract-address.md)) | none found |
| 4 | **Brand-new pool OHLCV + `unique_traders` field** (Dec 6, 2026 `unique_traders` counts distinct wallets per timeframe `m5`–`h24` to separate wash trading from organic volume) | `GET /onchain/networks/{network}/pools/{pool_address}/ohlcv/{timeframe}` ([Docs](https://docs.coingecko.com/reference/pool-ohlcv-contract-address.md)) + `/onchain/networks/{network}/new_pools` ([Docs](https://docs.coingecko.com/reference/latest-pools-network.md)) | none found |
| 5 | **xStocks / RWA onchain market data vs. underlying TradFi equity price** (weekend/after-hours depeg & spread tracking combining CoinGecko RWA tickers with Backed public underlying price) | `GET /rwas/markets`, `/rwas/{id}/tickers`, `/rwas/{id}/market_chart` ([Docs](https://docs.coingecko.com/reference/rwa-overview.md)) + Backed `/api/v2/public/assets/{symbol}/price-data` ([xStocks Docs](https://docs.xstocks.fi/developers/quickstart.md)) | Builder Kit "Tokenized stocks on Solana" recipe covers issuer comparison; dedicated weekend-depeg/spread tracker: none found |
| 6 | **Public company & government crypto treasury transaction history & holding charts** (includes FIGI identifiers added Nov 12, 2026 — cost-basis & timing analytics of corporate/sovereign buys) | `GET /public_treasury/{entity_id}/transaction_history` ([Docs](https://docs.coingecko.com/reference/public-treasury-transaction-history.md)) & `/public_treasury/{entity_id}/{coin_id}/holding_chart` ([Docs](https://docs.coingecko.com/reference/public-treasury-entity-chart.md)) | none found |
| 7 | **Derivatives underlying assets & funding/basis/OI (including RWA perps)** (`rwa_ids` filter added Nov 20, 2026; compares perp funding & basis across venues) | `GET /derivatives/underlyings` ([Docs](https://docs.coingecko.com/reference/derivatives-underlyings.md)) & `/derivatives` ([Docs](https://docs.coingecko.com/reference/derivatives-tickers.md)) | none found |
| 8 | **Onchain category-level DEX pool aggregation** (maps sector rotation directly at the DEX liquidity pool level rather than CEX-dominated coin categories) | `GET /onchain/categories` ([Docs](https://docs.coingecko.com/reference/categories-list.md)) & `/onchain/categories/{category_id}/pools` ([Docs](https://docs.coingecko.com/reference/pools-category.md)) | none found |
| 9 | **Solana wallet-level PnL, balances, transfers & trades** (Solana balances & transfers launched Dec 1, 2026 — enables cohort/smart-money wallet analytics without running a Solana indexer) | `GET /onchain/wallets/{address}/pnl` ([Docs](https://docs.coingecko.com/reference/wallet-pnl.md)), `/balances` ([Docs](https://docs.coingecko.com/reference/wallet-token-balances.md)), `/networks/solana/wallets/{address}/trades` ([Docs](https://docs.coingecko.com/reference/wallet-trades.md)) | Builder Kit "Wallet interface" recipe uses balances/PnL for single-wallet view; multi-wallet cohort/smart-money analytics: none found |
| 10 | **Developer holding percentage & anomalous trades / supply breakdown** (`developer_address` & `developer_holding_percentage` added June 16, 2026; anomalous trade flagging added Oct 20, 2026; `/coins/{id}/supply_breakdown` added June 10, 2026) | `GET /onchain/networks/{network}/tokens/{address}/info` ([Docs](https://docs.coingecko.com/reference/token-info-contract-address.md)), `/coins/{id}/supply_breakdown` ([Docs](https://docs.coingecko.com/reference/coins-id-supply-breakdown.md)), [Changelog](https://docs.coingecko.com/changelog.md) | none found |

---

## Part B — Solana Side for an Analytics Tool

### 5. What Can Be Done Cheaply and Free

- **Wallet reads via public Solana RPC**: Standard JSON-RPC methods `getTokenAccountsByOwner` (list SPL / Token-2022 holdings) and `getSignaturesForAddress` (recent tx history) work without an API key on `https://api.mainnet-beta.solana.com`, subject to strict public rate limits (see Section 6) ([Solana RPC Clusters](https://solana.com/docs/references/clusters) — *direct fetch returned 429; method names verified via search*). For higher reliability at $0, use Helius Free Tier or CoinGecko's new Solana wallet endpoints (`Dec 1, 2026`).
- **Jupiter APIs (Price, Quote/Swap, Recurring/DCA, Tokens)** — all verified directly from [Jupiter `llms.txt`](https://dev.jup.ag/llms.txt):
  - **Base URL & Auth**: Unified gateway `https://api.jup.ag` (legacy `lite-api.jup.ag`, `quote-api.jup.ag`, and `recurring/v1` are deprecated). **Keyless** works at **0.5 RPS** (20 RPS for `/swap/v2/execute`); a **Free API key** from [Jupiter Developer Portal](https://developers.jup.ag/portal) passed via `x-api-key` gives **1 RPS** (50 RPS for `/swap/v2/execute`) at $0 ([Rate Limits](https://developers.jup.ag/docs/portal/rate-limits.md)).
  - **Price V3**: `GET https://api.jup.ag/price/v3?ids={mints}` ([Price Docs](https://developers.jup.ag/docs/price/index.md)).
  - **Swap V2 (Quote + Execute / Build)**: `GET https://api.jup.ag/swap/v2/order` + `POST https://api.jup.ag/swap/v2/execute` (managed, no RPC needed), or `GET https://api.jup.ag/swap/v2/build` for custom transactions ([Swap V2 Docs](https://developers.jup.ag/docs/swap/index.md)).
  - **Recurring Orders (LO & DCA via Trigger V2)**: `POST https://api.jup.ag/trigger/v2/orders/dca` and `POST https://api.jup.ag/trigger/v2/orders/price` ([Trigger Docs](https://developers.jup.ag/docs/trigger/index.md)).
  - **Tokens V2**: `GET https://api.jup.ag/tokens/v2/search?query=...`, `/tag`, `/{category}/{interval}`, `/recent` — returns `organicScore`, audit flags (mint/freeze authority, top holders, `isSus`), liquidity, and holder count ([Tokens V2 Docs](https://developers.jup.ag/docs/tokens/index.md)).
- **Solana Actions & Blinks**:
  - **Spec**: HTTP APIs (`GET` returns action metadata/buttons, `POST` returns a signable Solana transaction) using the [`@solana/actions`](https://www.npmjs.com/package/@solana/actions) SDK ([Solana Actions GitHub](https://github.com/solana-developers/solana-actions)).
  - **Sharing on X & `dial.to`**: Wrap an Action URL with `https://dial.to/?action=solana-action:...` (or register the domain in Dialect's Actions Registry) so compatible X clients/extensions unfurl it into an interactive Blink card; `dial.to` acts as the fallback interstitial renderer ([Solana Actions Docs](https://solana.com/docs/advanced/actions) — *direct fetch 429; verified via GitHub README & search*).
- **Sign-In With Solana (SIWS)**:
  - Open Wallet-Standard specification replacing `connect` + `signMessage` with a single cryptographic `signIn` call to prove wallet ownership ([SIWS GitHub](https://github.com/phantom/sign-in-with-solana)). Free, zero onchain tx fees.
- **Tokenized Stocks on Solana (xStocks by Backed)**:
  - Issued natively on Solana using **SPL Token-2022 with the Scaled UI Amount extension** (for automated dividends/splits) ([xStocks Developer Docs](https://docs.xstocks.fi/developers.md)).
  - Official Solana mints use the `Xs...` address convention (verify via issuer API to avoid pump.fun copycats).
  - **Free public unauthenticated endpoints**: `GET https://api.backed.fi/api/v2/public/assets` (all assets, ISINs, deployments/mints) and `GET https://api.backed.fi/api/v2/public/assets/{symbol}/price-data` (underlying price) ([xStocks Quickstart](https://docs.xstocks.fi/developers/quickstart.md)).
- **Pyth Price Feeds**:
  - Pull-based oracle covering 500+ feeds (crypto, equities, FX, commodities, ETFs) with 400ms updates ([Pyth Core Docs](https://docs.pyth.network/llms-price-feeds-core.txt)).
  - **Important 2026 change**: While onchain contracts remain permissionless, **since August 26, 2026, every `hermes.pyth.network` request requires a Pyth API Key**; a free plan is available via [Pyth Pricing](https://www.pyth.network/pricing) ([Pyth `llms.txt`](https://docs.pyth.network/llms.txt)).
- **Helius Free Tier Limits** (directly verified from [Helius Plans & Pricing](https://www.helius.dev/docs/billing/plans.md)):
  - **$0/month**, **1,000,000 monthly credits**, **10 req/s** RPC rate limit, **2 req/s** DAS API, **2 req/s** Enhanced APIs, LaserStream WSS (standard Solana methods) included, Wallet API included, Parsed Events included (10 credits/req).

---

### 6. Demo Traps (One Line Each)

- **CoinGecko rate limits**: Every request — including `4xx` and `5xx` errors — counts toward your per-minute rate limit (Demo: 100 RPM, Basic: 300 RPM, Analyst: 500 RPM), and polling zero-cache onchain endpoints faster than 10s can burn extra credits ([Errors & Rate Limits](https://docs.coingecko.com/docs/errors-and-rate-limits.md), [Changelog](https://docs.coingecko.com/changelog.md)).
- **API key exposure in a client**: CoinGecko explicitly instructs storing your API key in a backend proxy rather than calling from the browser (which leaks keys, risks quota theft, and triggers CORS errors) and avoiding query-string keys in production ([Pro API Authentication](https://docs.coingecko.com/reference/authentication.md), [Errors & Rate Limits](https://docs.coingecko.com/docs/errors-and-rate-limits.md)).
- **Public Solana RPC limits**: `https://api.mainnet-beta.solana.com` enforces 100 req/10s per IP, 40 req/10s per RPC method, 40 concurrent connections, and 100 MB/30s before returning HTTP `429` — never rely on it for live demos ([Solana Clusters](https://solana.com/docs/references/clusters) — *direct fetch 429; limits verified via search*).
- **Devnet faucet limits**: Programmatic `requestAirdrop` frequently fails with HTTP `429`, and the web faucet caps allocations per wallet/IP per day ([Solana Faucet](https://faucet.solana.com/)).
- **Empty devnet liquidity**: CoinGecko Onchain/GeckoTerminal, xStocks (`Xs...` Token-2022 mints), and Jupiter routing operate on Solana mainnet-beta — devnet has no real DEX pools or indexed market data ([xStocks Docs](https://docs.xstocks.fi/developers.md), [Jupiter Swap V2](https://developers.jup.ag/docs/swap/index.md)).

---

## Appendix: Fetch Log

### URLs Fetched Successfully
- `https://docs.coingecko.com/llms.txt` (200)
- `https://docs.coingecko.com/sitemap.xml` (200)
- `https://docs.coingecko.com/changelog` & `https://docs.coingecko.com/changelog.md` (200)
- `https://docs.coingecko.com/docs/setting-up-your-api-key` & `.md` (200)
- `https://docs.coingecko.com/docs/errors-and-rate-limits.md` (200)
- `https://docs.coingecko.com/docs/querying-coin-data.md` (200)
- `https://docs.coingecko.com/reference/endpoint-overview.md` (200)
- `https://docs.coingecko.com/demo/reference/endpoint-overview.md` (200)
- `https://docs.coingecko.com/reference/authentication.md` (200)
- `https://docs.coingecko.com/ai-integration/mcp-server.md` (200)
- `https://docs.coingecko.com/ai-integration/agent-skill.md` (200)
- `https://docs.coingecko.com/openapi-specs/demo-api.json` & `pro-api.json` (200)
- `https://docs.coingecko.com/reference/*.md` (30 sampled endpoint reference pages: `networks-list`, `top-pools-network`, `latest-pools-network`, `trending-pools-network`, `pools-megafilter`, `pool-ohlcv-contract-address`, `pool-trades-contract-address`, `token-info-contract-address`, `top-token-holders-token-address`, `token-holders-chart-token-address`, `top-token-traders-token-address`, `categories-list`, `coins-categories`, `rwas-markets`, `exchanges`, `coins-id-tickers`, `derivatives-tickers`, `derivatives-underlyings`, `companies-public-treasury`, `coins-id-market-chart`, `coins-id-market-chart-range`, `coins-id-ohlc`, `crypto-global`, `global-defi`, `nfts-id`, `trending-search`, `wallet-pnl`, `coins-megafilter`, `global-fear-and-greed-chart`, `pool-liquidity-events-contract-address`) (200)
- `https://docs.coingecko.com/reference/onchain-holders-overview.md` & `public-treasury-transaction-history.md` (200)
- `https://raw.githubusercontent.com/coingecko/skills/main/README.md` (200)
- `https://gcko.io/cxmon0n` (302 → `https://superteam.fun/earn/hackathon/long-tail`)
- `https://superteam.fun/earn/hackathon/long-tail` (200, client-rendered SPA)
- `https://dev.jup.ag/llms.txt` (200 via curl; timed out on one earlier urllib attempt)
- `https://dev.jup.ag/docs/api-setup` (200)
- `https://www.helius.dev/docs/llms.txt`, `https://www.helius.dev/docs/billing/plans`, `https://www.helius.dev/docs/billing/plans.md` (200)
- `https://docs.pyth.network/llms.txt`, `https://docs.pyth.network/llms-price-feeds-core.txt`, `https://docs.pyth.network/price-feeds/fetch-price-updates` (200)
- `https://docs.xstocks.fi/`, `https://docs.xstocks.fi/llms.txt`, `https://docs.xstocks.fi/developers.md`, `https://docs.xstocks.fi/developers/quickstart.md` (200)
- `https://raw.githubusercontent.com/solana-developers/solana-actions/main/README.md` (200)
- `https://raw.githubusercontent.com/phantom/sign-in-with-solana/main/README.md` (200)
- `https://faucet.solana.com/` (200)

### URLs That Failed
- `https://www.coingecko.com/en/api/pricing` — HTTP 403 Forbidden
- `https://docs.coingecko.com/docs/common-errors-rate-limit` — HTTP 308 Permanent Redirect (superseded by `/docs/errors-and-rate-limits.md`)
- `https://solana.com/docs/references/clusters` — HTTP 429 Too Many Requests
- `https://solana.com/docs/rpc/http/gettokenaccountsbyowner` — HTTP 429 Too Many Requests
- `https://solana.com/docs/rpc/http/getsignaturesforaddress` — HTTP 429 Too Many Requests
- `https://solana.com/docs/advanced/actions` — HTTP 429 Too Many Requests
- `https://raw.githubusercontent.com/solana-foundation/solana-com/main/content/docs/references/clusters.mdx` (and `getTokenAccountsByOwner.mdx`, `getSignaturesForAddress.mdx`) — HTTP 404 Not Found
- `https://docs.dialect.to`, `https://docs.dialect.to/llms.txt` & `https://docs.dial.to` — DNS resolution failed (`getaddrinfo failed`)
- `https://dial.to` — HTTP 403 Forbidden
- `https://raw.githubusercontent.com/dialectlabs/blinks/main/README.md` — HTTP 404 Not Found
