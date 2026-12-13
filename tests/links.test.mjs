// Crawls the built site: every internal link, image and stylesheet must return 200,
// key routes are asserted explicitly, unknown paths must 404, and the form endpoints
// must report "opens soon" (not crash) when their env vars are missing.
// Needs a production build first: `npm run build && npm run test:links`.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { createServer } from "node:net";
import { crawl } from "../lib/crawl.mjs";
import { computeStats } from "../lib/snapshot.mjs";
import { buildHeadline } from "../lib/headline.mjs";
import { computeExactHourSensitivity } from "../lib/sensitivity.mjs";
import { computeControls } from "../lib/controls.mjs";

const root = new URL("../", import.meta.url);
const slugs = readdirSync(new URL("data/events/", root)).filter((f) => f.endsWith(".json")).map((f) => f.slice(0, -5));
const events = slugs.map(slug => JSON.parse(readFileSync(new URL(`data/events/${slug}.json`, root), "utf8")));
const stats = computeStats(events);
// The hero, headline and controls section describe the primary (Upbit) study; other exchanges are a replication.
const primary = events.filter(e => !e.exchange || e.exchange === "Upbit");
let server, origin;

const freePort = () => new Promise((res) => { const s = createServer().listen(0, () => { const { port } = s.address(); s.close(() => res(port)); }); });

before(async () => {
  assert.ok(existsSync(new URL(".next/BUILD_ID", root)), "run `npm run build` before the link test");
  const port = await freePort();
  origin = `http://localhost:${port}`;
  // Strip form env vars so the test checks the graceful "opens soon" path regardless of local .env.
  const env = { ...process.env, PORT: String(port), VERCEL: "", RESEND_API_KEY: "", FEEDBACK_TO_EMAIL: "", RESEND_AUDIENCE_ID: "" };
  server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", String(port)], { cwd: root, env, stdio: "ignore" });
  for (let i = 0; i < 100; i++) {
    try { if ((await fetch(origin + "/")).ok) return; } catch { /* not up yet */ }
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error("next start did not come up");
});

after(() => server?.kill());

test("CSV preserves the full sample and leaves unavailable returns blank", async () => {
  const response = await fetch(origin + "/events.csv");
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type"), /^text\/csv/);
  const [header, ...records] = (await response.text()).trim().split(/\r?\n/);
  const columns = header.split(",");
  const docs = readFileSync(new URL("README.md", root), "utf8").split("## Events CSV")[1].split("## ")[0];
  assert.deepEqual(columns, Array.from(docs.matchAll(/^\| `([a-z0-9_]+)` \|/gm), match => match[1]));
  assert.deepEqual(columns.slice(11), [
    "baseline_close_utc", "before_span_minutes", "after_span_minutes", "paired_eligible", "source",
    "sol_pre_1h_pct", "sol_post_1h_pct", "own_hours", "before_rank_own_hours_pct", "after_rank_own_hours_pct",
    "minutes_after_other_exchange",
  ]);
  assert.equal(records.length, slugs.length);
  const rows = records.map(record => {
    const cells = record.split(",").map(value => value.replace(/^"|"$/g, ""));
    assert.equal(cells.length, columns.length);
    return Object.fromEntries(columns.map((key, i) => [key, cells[i]]));
  });
  for (const row of rows) {
    assert.equal(row.paired_eligible, row.pre_1h_pct && row.post_1h_pct ? "yes" : "no");
    assert.match(row.source, new RegExp(`^https://cryptolisting\\.ws/listings/${row.exchange.toLowerCase()}-spot-listing-`));
  }
  assert.equal(rows.filter(row => row.paired_eligible === "yes").length, events.filter(e => Number.isFinite(e.returns.pre_1h) && Number.isFinite(e.returns.post_1h)).length);
  const sanc = rows.find(row => row.symbol === "SANC" && row.exchange === "Upbit");
  assert.equal(sanc.baseline_close_utc, "2026-11-13T02:15:00.000Z");
  assert.equal(sanc.before_span_minutes, "55");
  assert.equal(sanc.after_span_minutes, "70");
  assert.equal(sanc.source, "https://cryptolisting.ws/listings/upbit-spot-listing-sanc-2026-11-13/");
  const bmt = rows.find(row => row.symbol === "BMT");
  assert.equal(bmt.pre_1h_pct, "");
  assert.equal(bmt.before_span_minutes, "");
  assert.equal(bmt.after_span_minutes, "75");
  assert.equal(bmt.paired_eligible, "no");
  for (const slug of slugs) assert.ok(rows.some(row => row.event_url.includes("/e/" + slug)));
});

test("dashboard serves headline statistics and every event row without JavaScript", async () => {
  const html = (await (await fetch(origin + "/app")).text()).replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "");
  assert.doesNotMatch(html, /Loading listing events/);
  const main = html.match(/<main\b[^>]*>[\s\S]*?<\/main>/)?.[0] ?? "";
  assert.match(main, /href="#excluded-notices"/);
  const section = main.match(/<section[^>]*id="excluded-notices"[^>]*>[\s\S]*?<\/section>/)?.[0] ?? "";
  assert.doesNotMatch(section, /<details\b|\shidden\b/);
  const { excluded } = JSON.parse(readFileSync(new URL("data/exclusions.json", root), "utf8"));
  assert.equal(section.match(/class="reason-cell"/g)?.length, excluded.length);
  for (const notice of excluded) {
    assert.ok(section.includes(notice.source));
    assert.ok(section.includes(notice.reason.replaceAll("<", "&lt;")));
  }
  const { preText, postText } = buildHeadline(events);
  assert.ok(main.includes(preText));
  assert.ok(main.includes(postText));
  assert.ok(main.includes("$" + stats.totalFirstMinuteUsd.toLocaleString("en-US")));
  const table = main.match(/<tbody>[\s\S]*?<\/tbody>/)?.[0] ?? "";
  assert.equal(table.match(/<tr\b/g)?.length, slugs.length);
  for (const slug of slugs) assert.ok(table.includes(`href="/e/${slug}"`), slug);
});

test("every internal link, image and stylesheet reachable from the site returns 200", async () => {
  const { pages, failures } = await crawl(origin, ["/", "/app", "/methodology"]);
  assert.deepEqual(failures, []);
  for (const s of slugs) assert.equal(pages.get(`/e/${s}`), 200, `event page /e/${s} is linked and returns 200`);
  assert.ok(pages.size > slugs.length + 10, `crawled ${pages.size} URLs`);
});

test("home and methodology serve the exact median and same-pool comparison without scripts", async () => {
  const read = async path => (await (await fetch(origin + path)).text()).replace(/<script\b[^>]*>[\s\S]*?<\/script>|<!--.*?-->/gi, "");
  const home = await read("/");
  const { strict } = computeExactHourSensitivity(primary);
  const { rows, absolute, windows } = computeControls(primary);
  assert.ok(home.match(/<p class="hero-exact">.*?<\/p>/)?.[0].includes(strict.postText));
  assert.ok(home.match(/<p class="hero-controls">.*?<\/p>/)?.[0].includes(`${absolute.above90} of ${rows.length}`));
  assert.ok(home.includes('href="/methodology#controls"'));
  const section = (await read("/methodology")).match(/<section id="controls".*?<\/section>/s)?.[0] ?? "";
  assert.ok(section.includes(`${windows} earlier hours`));
  for (const row of rows) assert.ok(section.includes(`href="/e/${row.slug}"`));
});

test("home advertises absolute social images and serves a 1200x675 headline PNG", async () => {
  const html = await (await fetch(origin + "/")).text();
  assert.match(html, /property="og:image" content="https?:\/\/[^"]+"/);
  assert.match(html, /name="twitter:image" content="https?:\/\/[^"]+\/summary-card\.png"/);
  const card = await fetch(origin + "/summary-card.png");
  assert.equal(card.status, 200);
  assert.equal(card.headers.get("content-type"), "image/png");
  const png = Buffer.from(await card.arrayBuffer());
  assert.equal(png.subarray(0, 8).toString("hex"), "89504e470d0a1a0a");
  assert.equal(png.readUInt32BE(16), 1200);
  assert.equal(png.readUInt32BE(20), 675);
});

test("explicit routes: pages, share cards, OG images", async () => {
  const paths = ["/", "/app", "/methodology", "/opengraph-image", ...slugs.flatMap((s) => [`/e/${s}`, `/e/${s}/opengraph-image`])];
  for (const p of paths) {
    const r = await fetch(origin + p, { redirect: "manual" });
    assert.equal(r.status, 200, p);
    if (p.endsWith("opengraph-image")) assert.equal(r.headers.get("content-type"), "image/png", p);
    await r.arrayBuffer();
  }
});

test("unknown pages and events return the branded 404", async () => {
  for (const p of ["/does-not-exist", "/e/not-a-real-event"]) {
    const r = await fetch(origin + p);
    assert.equal(r.status, 404, p);
    assert.match(await r.text(), /Page not found/);
  }
});

test("GitHub link is hidden while PUBLIC_REPO_URL is unset", async () => {
  // PUBLIC_REPO_URL is read at build time; when the build ran without it, no page may link to GitHub.
  if (process.env.PUBLIC_REPO_URL) return;
  for (const p of ["/", "/app", "/methodology"]) assert.doesNotMatch(await (await fetch(origin + p)).text(), /href="https:\/\/github\.com/, p);
});

test("form endpoints degrade to 'opens soon' without env vars", async () => {
  for (const p of ["/api/feedback", "/api/subscribe"]) {
    const g = await fetch(origin + p);
    assert.equal(g.status, 200, p);
    assert.deepEqual(await g.json(), { enabled: false });
    const headers = { origin, "content-type": "application/json" };
    const r = await fetch(origin + p, { method: "POST", headers, body: JSON.stringify({ rating: 5, message: "hello", email: "a@b.co", consent: true }) });
    assert.equal(r.status, 503, p);
    const bad = await fetch(origin + p, { method: "POST", headers, body: "{not json" });
    assert.equal(bad.status, 400, `${p} rejects malformed JSON`);
  }
});

test("sitemap.xml and robots.txt list every page on one origin", async () => {
  const sm = await fetch(origin + "/sitemap.xml");
  assert.equal(sm.status, 200);
  const xml = await sm.text();
  const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  for (const p of ["/", "/app", "/methodology", ...slugs.map((s) => `/e/${s}`)]) assert.ok(locs.some((l) => new URL(l).pathname === p), `sitemap has ${p}`);
  assert.equal(new Set(locs.map((l) => new URL(l).origin)).size, 1, "single origin");
  const robots = await (await fetch(origin + "/robots.txt")).text();
  assert.match(robots, /Sitemap: https?:\/\/[^\s]+\/sitemap\.xml/);
});
