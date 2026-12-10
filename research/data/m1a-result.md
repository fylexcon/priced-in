# M1a result: PASS (one real event, end to end)

Run 10 Dec 2026, ~09:55 TR (run_at 2026-12-10T06:55:16Z), `node scripts/feasibility.mjs`. Raw output: `research/data/feasibility-output.json`. All latencies were **measured via WARP** (Cloudflare WARP on Selim's PC).

Event: Upbit spot listing notice for SANC (Sanctum). T = 2026-11-13T02:25:01Z (CryptoListing.ws detection 02:25:01.362; COINOTAG ID 20261113022501).

| Check | Result |
|---|---|
| CoinGecko mint | `sanctum-2` → `CLoUDKc4Ane7HeQcPpE3YHnznRxhMimJ4MyaUqyHFzAu` (onchain ticker CLOUD) |
| Pool rule (most USD volume in [T-24h,T) among top 3) | Meteora CLOUD/USDC `F1KKNyUCsQcZLRjwQ4abX6Ri8gDAQ46nHwSHFKA5sFQv` $27,755; Orca CLOUD/SOL $6,808; Meteora CLOUD/INF $391 |
| 5-min candles cover all cutoffs | 400 candles, 2026-11-09 to T+6h. Yes |
| Returns (completed candles, ≤30 min stale) | T-24h→T **-0.42%**; T-1h→T **-0.47%**; T→+1h **+146.67%**; T→+6h **+123.39%** |
| Hand check of one boundary | Last completed candle before T: 02:10 open, close 0.04363 (no trades 02:15-02:25). Cutoff T+1h: 03:20 candle close 0.10761. 0.10761/0.04363-1 = +146.6%. Matches |
| The notice candle | 02:25 candle: open 0.04363 → close 0.09609, $542k volume, vs $0 volume in the previous hour |
| trades/range [T-1h, T) | Works (`from`/`to` unix, `token=<mint>`, `meta.next_cursor` = null, 1 page). Response was inclusive of T: 9 raw trades, 2 strictly before T (sells of $0.21 each), **0 buys before T**. Pagination with >300 trades is untested |
| Trades AT T (same second as the notice) | 7 trades at 02:25:01Z, incl. buys of $32,519 and $17,293 |
| Solana verification of 2 swaps (RPC `getTransaction`) | `5n2DWGVq…` and `3vntk7RS…`: both slot 468758353, blockTime 02:25:01 UTC, no error; signer = CoinGecko's `tx_from_address`; signers gained 964,933 and 551,553 CLOUD. **The trades were routed through 3 pools**, so CoinGecko's per-pool leg (633,358 / 381,971) is smaller than the wallet's total gain. Solscan UI not checked; RPC is the primary source |
| `/news?coin_id=sanctum-2&type=news` | 20 items on page 1, 2026-09-24 to 2026-11-27 (Lookonchain, PANews...) |
| Credits and latency | 11 CoinGecko calls (9 for the event + 2 `/key`); account credit counter moved by 10 (account-wide). Median CoinGecko latency **544 ms (measured via WARP)**. Jupiter Price v3: 200, 1,217 ms (via WARP), $0.0510 |
| Solana RPC in the script | `ok:false` in the run, but the same `getSignaturesForAddress` call succeeded by hand right after. Likely public-RPC rate limiting. Logging was added; production should use a Helius free key |

## What this means for the product
- SANC is a clean **"not priced in"** case: flat for 24 h, no buys in the hour before, then +120% in the notice's own 5-minute candle.
- The sharper, shareable finding: **the first $50k of Solana buys landed in the same second as the notice** (same slot). That is reaction speed, not prior knowledge. It suggests a second card number: "first Solana buy after the notice: +0 s / slot".
- Accuracy rules confirmed: use completed candles; filter `[T-1h, T)` strictly (the API range is inclusive); sum a wallet's legs across pools per transaction.
- Cost: ~9 calls per event → 15 events ≈ 135 calls. Negligible against 500k/month.

## Correction after the independent pipeline review (10 Dec 2026)

An independent review of lib/returns.mjs and scripts/build-events.mjs found the following, and we fixed it:

- **Pool legs are netted by token amount for each transaction.** Before, the first leg set the direction and the USD of every leg was added. Cached SANC tx `58aSCvGw…` bought and sold exactly 29,299.96 CLOUD, yet was counted as a $3,357 buy. It is now "flat".
- **The notice's own block second is reported separately.** Block times are whole seconds and T is sub-second, so trades in that second can't be ordered against the notice. "First buy" now means the first block second *after* T, reported as a group, because order inside a block is unknown.
- **Incomplete trade windows are not published.** That covers an API error or hitting the page cap. Pool volume now uses only completed hourly candles inside [T-24h, T).

Effect on SANC: the first-minute total was 401 buys / $259,636 and is now the figure in data/events/sanc-upbit-2026-11-13.json ($242,283). Pre-hour buys are unchanged ($193). For all 15 events: the same events are kept, no pool choice changed, and pre_24h/pre_1h/post_1h are unchanged.
