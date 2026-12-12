// Builds data/notices.upbit.json: every Upbit spot-listing notice in the CryptoListing.ws archive,
// with its detection time (UTC, microseconds). No API key needed.
// Usage: node scripts/fetch-notices.mjs           refetch every notice page and rewrite the file
//        node scripts/fetch-notices.mjs --merge   fetch only pages not already stored; existing records are kept
//                                                 byte for byte, and the file is rewritten only if something was added
import { writeFileSync, mkdirSync, readFileSync, existsSync } from "node:fs";
import { fetchNotices } from "../lib/notices.mjs";
import { fetchNewNotices } from "../lib/live.mjs";

const file = new URL("../data/notices.upbit.json", import.meta.url);
mkdirSync(new URL("../data/", import.meta.url), { recursive: true });

if (process.argv.includes("--merge")) {
  const existing = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : [];
  const { notices, added, indexPaths } = await fetchNewNotices(existing);
  if (added.length) writeFileSync(file, JSON.stringify(notices, null, 2));
  console.log(
    `index lists ${indexPaths} notices; ${existing.length} stored; ${added.length} new` +
      (added.length ? `: ${added.map((n) => n.ticker ?? n.path).join(", ")}` : "")
  );
} else {
  const notices = await fetchNotices();
  writeFileSync(file, JSON.stringify(notices, null, 2));
  console.log(
    `${notices.length} notices, ${notices.filter((n) => n.error).length} errors`
  );
}
