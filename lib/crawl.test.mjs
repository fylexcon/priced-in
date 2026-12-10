import { test } from "node:test";
import assert from "node:assert/strict";
import { extractLinks, internalPath, crawl } from "./crawl.mjs";

test("extractLinks finds hrefs, srcs and og:image", () => {
  const html = `<a href="/app">x</a><img src="/brand/a.svg" alt=""><link rel="stylesheet" href="/_next/s.css">
    <meta property="og:image" content="https://site.test/opengraph-image?v=1&amp;x=2"><a href="#faq">f</a>`;
  assert.deepEqual(extractLinks(html).sort(), ["#faq", "/_next/s.css", "/app", "/brand/a.svg", "https://site.test/opengraph-image?v=1&x=2"].sort());
});

test("internalPath keeps same-origin paths only", () => {
  const o = "http://localhost:3000";
  assert.equal(internalPath("/e/x", o + "/", o), "/e/x");
  assert.equal(internalPath("https://solscan.io/tx/1", o + "/", o), null);
  assert.equal(internalPath("mailto:a@b.co", o + "/", o), null);
  assert.equal(internalPath("#faq", o + "/", o), null);
  assert.equal(internalPath("/#faq", o + "/", o), "/");
});

test("crawl reports broken links with the page that linked them", async () => {
  const site = { "/": '<a href="/a">a</a><a href="/missing">m</a>', "/a": '<a href="/">home</a>' };
  const fetchImpl = async (url) => {
    const p = new URL(url).pathname;
    const body = site[p];
    return { status: body ? 200 : 404, headers: new Map([["content-type", "text/html"]]), text: async () => body ?? "", arrayBuffer: async () => new ArrayBuffer(0) };
  };
  const r = await crawl("http://t.test", ["/"], { fetchImpl });
  assert.deepEqual(r.failures, [{ path: "/missing", status: 404, from: "/" }]);
  assert.equal(r.pages.get("/a"), 200);
});
