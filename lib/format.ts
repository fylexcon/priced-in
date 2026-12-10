/**
 * Formats a percentage value with an explicit `+` or `-` sign (e.g. `+146.67%`, `-0.47%`).
 * Returns `"n/a"` for null/undefined/NaN values.
 */
export function formatSignedPercent(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return "n/a";
  }
  const sign = value > 0 ? "+" : value < 0 ? "-" : "";
  return `${sign}${Math.abs(value).toFixed(2)}%`;
}

/**
 * Classifies a percentage return for color coding:
 * neutral grey for |x| < 2% or null, green for >= +2%, red for <= -2%.
 */
export function returnTone(
  value: number | null | undefined
): "pos" | "neg" | "neutral" {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return "neutral";
  }
  if (Math.abs(value) < 2) {
    return "neutral";
  }
  return value > 0 ? "pos" : "neg";
}

/**
 * Formats an ISO timestamp string as a compact UTC date-time string (e.g. `2026-11-13 02:25 UTC`).
 */
export function formatUtcTimestamp(iso: string | null | undefined): string {
  if (!iso) return "n/a";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }
  return date.toISOString().slice(0, 16).replace("T", " ") + " UTC";
}

/**
 * Formats an ISO timestamp string with seconds (e.g. `2026-11-13 02:25:01 UTC`).
 */
export function formatUtcTimestampWithSeconds(
  iso: string | null | undefined
): string {
  if (!iso) return "n/a";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }
  return date.toISOString().slice(0, 19).replace("T", " ") + " UTC";
}

/**
 * Formats an ISO timestamp string as a UTC date (`YYYY-MM-DD`).
 */
export function formatUtcDate(iso: string | null | undefined): string {
  if (!iso) return "n/a";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }
  return date.toISOString().slice(0, 10);
}

/**
 * Formats a USD amount with thousands separators. Returns `"n/a"` for null/undefined/NaN.
 */
export function formatUsd(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return "n/a";
  }
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(value);
}

/**
 * Formats an integer count with thousands separators. Returns `"n/a"` for null/undefined/NaN.
 */
export function formatCount(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return "n/a";
  }
  return new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 0,
  }).format(value);
}

/**
 * Shortens a Solana wallet address or transaction signature (e.g. `APVT…YuLu`).
 */
export function shortenAddress(
  value: string | null | undefined,
  head = 4,
  tail = 4
): string {
  if (!value) return "n/a";
  if (value.length <= head + tail + 1) return value;
  return `${value.slice(0, head)}…${value.slice(-tail)}`;
}

/**
 * Formats a chain slug like `polygon-pos` or `ethereum` for display.
 */
export function formatChainName(chain: string | null | undefined): string {
  if (!chain) return "other chain";
  const map: Record<string, string> = {
    ethereum: "Ethereum",
    "polygon-pos": "Polygon",
    "binance-smart-chain": "BNB Chain",
    arbitrum: "Arbitrum",
    "arbitrum-one": "Arbitrum",
    base: "Base",
    solana: "Solana",
  };
  return map[chain.toLowerCase()] ?? chain;
}
