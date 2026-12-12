// Site-wide constants. Keep claims here factual: no user counts, testimonials or quotes.
import { publicRepoUrl } from "./repo-url.mjs";

/** null unless PUBLIC_REPO_URL is set (repo stays private until then; no link that would 404). */
export const REPO_URL: string | null = publicRepoUrl();
export const COINGECKO_API_URL = "https://www.coingecko.com/en/api";
/**
 * Demo video: paste the YouTube, Loom or X link here, or set DEMO_VIDEO_URL in Vercel and redeploy
 * (the environment variable wins). The landing slot stays hidden until a valid link is set.
 */
export const DEMO_VIDEO_URL: string | null = null;

/** Every CoinGecko endpoint the build pipeline (scripts/build-events.mjs) calls. */
export const COINGECKO_ENDPOINTS: { label: string; path: string; use: string }[] = [
  { label: "Coin list", path: "/coins/list?include_platform=true", use: "Map each Upbit ticker to coins that have a Solana mint." },
  { label: "Search", path: "/search", use: "Rank same-symbol candidates when a ticker is ambiguous." },
  { label: "Upbit tickers", path: "/coins/{id}/tickers?exchange_ids=upbit", use: "Keep a match only if that coin actually trades on Upbit." },
  { label: "Coin details", path: "/coins/{id}", use: "Exclude stablecoins and record the token's native chain." },
  { label: "Token pools", path: "/onchain/networks/solana/tokens/{mint}/pools", use: "Find candidate Solana DEX pools." },
  { label: "Hourly OHLCV", path: "/onchain/networks/solana/pools/{pool}/ohlcv/hour", use: "Rank the top three pools by completed hourly USD volume before T." },
  { label: "Five-minute OHLCV", path: "/onchain/networks/solana/pools/{pool}/ohlcv/minute", use: "Price paths and the four window returns." },
  { label: "Historical trades", path: "/onchain/networks/solana/tokens/{mint}/trades/range", use: "Buys across all Solana pools, netted per transaction." },
];
