// Builds data/notices.<exchange>.json: every spot-listing notice for one exchange in the CryptoListing.ws archive,
// with its detection time (UTC, microseconds). No API key needed.
// Usage: node scripts/fetch-notices.mjs [--exchange=upbit|bithumb|binance]           refetch every notice page and rewrite the file
//        node scripts/fetch-notices.mjs [--exchange=...] --merge   fetch only pages not already stored; existing records are kept
//                                                 byte for byte, and the file is rewritten only if something was added
import { writeFileSync, mkdirSync, readFileSync, existsSync } from "node:fs";
import { fetchNotices, EXCHANGES } from "../lib/notices.mjs";
import { fetchNewNotices } from "../lib/live.mjs";

const exchange = (process.argv.find((a) => a.startsWith("--exchange="))?.split("=")[1] ?? "upbit").toLowerCase();
if (!EXCHANGES[exchange]) throw new Error(`Unknown exchange "${exchange}"; use one of ${Object.keys(EXCHANGES).join(", ")}`);
const file = new URL(`../data/notices.${exchange}.json`, import.meta.url);
mkdirSync(new URL("../data/", import.meta.url), { recursive: true });

if (process.argv.includes("--merge")) {
  const existing = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : [];
  const { notices, added, indexPaths } = await fetchNewNotices(existing, { exchange });
  if (added.length) writeFileSync(file, JSON.stringify(notices, null, 2));
  console.log(
    `${exchange}: index lists ${indexPaths} notices; ${existing.length} stored; ${added.length} new` +
      (added.length ? `: ${added.map((n) => n.ticker ?? n.path).join(", ")}` : "")
  );
} else {
  const notices = await fetchNotices({ exchange });
  writeFileSync(file, JSON.stringify(notices, null, 2));
  console.log(
    `${exchange}: ${notices.length} notices, ${notices.filter((n) => n.error).length} errors`
  );
}
