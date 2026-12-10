// Builds data/notices.upbit.json: every Upbit spot-listing notice in the CryptoListing.ws archive,
// with its detection time (UTC, microseconds). No API key needed.
// Usage: node scripts/fetch-notices.mjs
import { writeFileSync, mkdirSync } from "node:fs";
import { fetchNotices } from "../lib/notices.mjs";

const notices = await fetchNotices();
mkdirSync(new URL("../data/", import.meta.url), { recursive: true });
writeFileSync(
  new URL("../data/notices.upbit.json", import.meta.url),
  JSON.stringify(notices, null, 2)
);
console.log(
  `${notices.length} notices, ${notices.filter((n) => n.error).length} errors`
);
