// Builds data/notices.upbit.json: every Upbit spot-listing notice in the CryptoListing.ws archive,
// with its detection time (UTC, microseconds). No API key needed.
// Usage: node scripts/fetch-notices.mjs
import { writeFileSync, mkdirSync } from "node:fs";

const BASE = "https://cryptolisting.ws";
const UA = { "user-agent": "Mozilla/5.0 (priced-in research script)" };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const index = await (await fetch(`${BASE}/latest-listings/upbit/`, { headers: UA })).text();
const paths = [...new Set([...index.matchAll(/href="(\/listings\/upbit-spot-listing-[^"]+)"/g)].map((m) => m[1]))];

const notices = [];
for (const p of paths) {
  const html = await (await fetch(BASE + p, { headers: UA })).text();
  const text = html.replace(/<[^>]+>/g, "");
  const m = text.match(/published a (.*?) announcement for ([A-Z0-9]+), detected by CryptoListing\.ws on (.*?) UTC/);
  if (!m) { notices.push({ path: p, error: "parse failed" }); continue; }
  const [, type, ticker, when] = m; // e.g. "November 13, 2026 02:25:01.362262"
  const [datePart, timePart] = [when.replace(/ \d{2}:\d{2}:.*$/, ""), when.match(/\d{2}:\d{2}:\d{2}\.\d+/)[0]];
  const iso = new Date(`${datePart} ${timePart.slice(0, 8)} UTC`).toISOString().replace(".000Z", "Z");
  notices.push({ ticker, type, detected_utc: `${datePart} ${timePart} UTC`, t: iso, source: BASE + p });
  await sleep(250);
}
notices.sort((a, b) => (a.t || "").localeCompare(b.t || ""));
mkdirSync(new URL("../data/", import.meta.url), { recursive: true });
writeFileSync(new URL("../data/notices.upbit.json", import.meta.url), JSON.stringify(notices, null, 2));
console.log(`${notices.length} notices, ${notices.filter((n) => n.error).length} parse errors`);
