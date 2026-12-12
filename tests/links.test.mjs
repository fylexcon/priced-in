// Crawls the built site: every internal link, image and stylesheet must return 200,
// key routes are asserted explicitly, unknown paths must 404, and the form endpoints
// must report "opens soon" (not crash) when their env vars are missing.
// Needs a production build first: `npm run build && npm run test:links`.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";
import { createServer } from "node:net";
import { crawl } from "../lib/crawl.mjs";

const root = new URL("../", import.meta.url);
const slugs = readdirSync(new URL("data/events/", root)).filter((f) => f.endsWith(".json")).map((f) => f.slice(0, -5));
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
  assert.equal(header.split(",")[4], "pre_1h_pct");
  assert.equal(records.length, slugs.length);
  const rows = records.map(row => row.split(","));
  assert.equal(rows.filter(row => row[4] && row[5]).length, 14);
  for (const slug of slugs) assert.ok(rows.some(row => row[9].includes("/e/" + slug)));
});

test("every internal link, image and stylesheet reachable from the site returns 200", async () => {
  const { pages, failures } = await crawl(origin, ["/", "/app", "/methodology"]);
  assert.deepEqual(failures, []);
  for (const s of slugs) assert.equal(pages.get(`/e/${s}`), 200, `event page /e/${s} is linked and returns 200`);
  assert.ok(pages.size > slugs.length + 10, `crawled ${pages.size} URLs`);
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
