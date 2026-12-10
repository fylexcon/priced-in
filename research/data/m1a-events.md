# M1a candidate events: Upbit spot listings (offline prep, K1)

Prepared 10 Dec 2026, ~12:45 TR, offline: no CoinGecko or Solana calls were made. CoinGecko is blocked from this PC until WARP is confirmed.

## Source of event times
- **CryptoListing.ws archive** of Upbit notices, with detection time to the microsecond: https://cryptolisting.ws/latest-listings/upbit/ . It holds 109 Upbit spot-listing pages from 14 Apr to 9 Dec 2026 (read 10 Dec ~12:35 TR). The detection time is the observer's time (when their feed saw the notice), so it is an upper bound on the publish time. Their feed claims sub-second latency (not verified).
- Cross-check for the M1a event: COINOTAG breaking-news URL `upbit-will-list-sanc-20261113022501` (https://en.coinotag.com/breakingnews/upbit-will-list-sanc-20261113022501) encodes 2026-11-13 02:25:01, matching CryptoListing's 02:25:01.362 UTC. The time zone of the COINOTAG ID is assumed UTC because it matches; not verified.
- Upbit's own notice page (upbit.com) is blocked from this PC: **not verified directly**.
- Lesson for K1: Solana Compass wrote "Upbit's 02:31 UTC announcement" for SANC. That is 6 minutes later than the two sources above. Article times are not event times.

## Rule
- Window: all Upbit spot-listing notices 14 Apr - 9 Dec 2026 in the archive (109).
- Keep tokens whose CoinGecko `platforms.solana` mint exists and that have a Solana pool trading in the 24 h before T.
- For tokens listed twice (e.g. MPLX 3 Jul and 20 Oct), use the first notice; later market additions are listed as excluded with a reason.
- Pool rule: among the token's Solana pools, the one with the most trades in [T-24h, T). This must be checked with the API.
- The Solana status below is my belief from public knowledge, **not verified**. CoinGecko `platforms` decides at M1a.

## Candidates (Solana status to verify)
| # | Ticker | Notice detected (UTC) | Archive page | Belief | Note |
|---|---|---|---|---|---|
| 1 | **SANC** (M1a event) | 2026-11-13 02:25:01.362 | /listings/upbit-spot-listing-sanc-2026-11-13/ | Solana (Sanctum; "former CLOUD token") | Cross-checked with COINOTAG. Solana Compass reports flat ~$0.0436 through 12 Nov, then a big move around the notice |
| 2 | CARDS | 2026-11-05 06:03:04.601 | /listings/upbit-spot-listing-cards-2026-11-05/ | Solana (Collector Crypt) | |
| 3 | USELESS | 2026-09-08 10:25:32.505 | /listings/upbit-spot-listing-useless-2026-09-08/ | Solana memecoin | |
| 4 | KMNO | 2026-08-07 02:09:45.691 | /listings/upbit-spot-listing-kmno-2026-08-07/ | Solana (Kamino) | |
| 5 | MPLX | 2026-07-03 03:00:01.485 | /listings/upbit-spot-listing-mplx-2026-07-03/ | Solana (Metaplex) | Second notice 2026-10-20 09:00:01.565 → excluded (repeat) |
| 6 | SLX | 2026-06-01 02:45:00.601 | /listings/upbit-spot-listing-slx-2026-06-01/ | Solana (Solstice); Upbit said Solana-network transfers only (https://en.bitcoinsistemi.com/bitcoin-exchanges-bithumb-and-upbit-announce-they-will-list-this-altcoin-on-their-spot-trading-platf/) | |
| 7 | IO | 2026-05-29 09:00:00.794 | /listings/upbit-spot-listing-io-2026-05-29/ | Solana (io.net) | |
| 8 | WIF | 2026-05-06 05:00:00.663 | /listings/upbit-spot-listing-wif-2026-05-06/ | Solana memecoin | |
| 9 | CASHCAT | 2026-09-28 05:27:05.387 | /listings/upbit-spot-listing-cashcat-2026-09-28/ | Unknown | |
| 10 | SPX | 2026-06-16 02:12:27.280 | /listings/upbit-spot-listing-spx-2026-06-16/ | Mainly Ethereum; a Solana version exists (unclear which is canonical) | Likely excluded |
| 11 | MEME2 | 2026-12-02 10:12:07.798 | /listings/upbit-spot-listing-meme2-2026-12-02/ | Unknown | |
| 12 | SOON | 2026-04-17 05:00:02.902 | /listings/upbit-spot-listing-soon-2026-04-17/ | SVM chain token; mint chain unclear | |
| 13 | PONS | 2026-10-08 02:37:41.757 | /listings/upbit-spot-listing-pons-2026-10-08/ | Unknown | |
| 14 | CHIP | 2026-04-21 06:16:24.269 | /listings/upbit-spot-listing-chip-2026-04-21/ | Unknown | |
| 15 | GEOD | 2026-07-27 (page parse failed) | /listings/upbit-spot-listing-geod-2026-07-27/ | Solana (Geodnet), not verified | Re-read the page |

All archive pages are under https://cryptolisting.ws . The other ~94 notices in the archive are assumed non-Solana until M1b checks each against CoinGecko `platforms` (the exclusions list will name each one).

## Pools to query at M1a (SANC)
1. `GET /coins/{id}` (from `/search?query=SANC`) → `platforms.solana` = canonical mint.
2. `GET /onchain/networks/solana/tokens/{mint}/pools?page=1` → candidate pools (expect Sanctum / Raydium / Meteora / Orca pairs vs SOL or USDC). Not known offline.
3. For each of the top 3 pools: `GET /onchain/networks/solana/pools/{pool}/ohlcv/hour?aggregate=1&before_timestamp=T&limit=24&token={mint}` → pick the pool with the most USD volume in [T-24h, T) (the fixed rule; volume is used instead of trade count to save calls).
4. On that pool: `ohlcv/minute?aggregate=5&before_timestamp=T+6h&limit=400&token={mint}` and `trades/range` for [T-1h, T).
5. Hand-check one boundary return against the candles, and check 2 swap signatures on Solscan (recipient, mint received, time).

T for SANC = 1794536701 (2026-11-13T02:25:01Z). Check: `node -e "console.log(Date.parse('2026-11-13T02:25:01Z')/1000)"`.
