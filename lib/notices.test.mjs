import { test } from "node:test";
import assert from "node:assert/strict";
import {
  extractListingPaths,
  fetchNotices,
  parseNoticePage,
  validateNoticeArchive,
} from "./notices.mjs";

function htmlRes(body, status = 200) {
  return {
    status,
    ok: status >= 200 && status < 300,
    async text() {
      return body;
    },
  };
}

const VALID_DETAIL_HTML = (ticker, when) =>
  `<html><body><p>Upbit published a Spot Listing announcement for ${ticker}, detected by CryptoListing.ws on ${when} UTC.</p></body></html>`;

test("fetchNotices throws on non-2xx index response", async () => {
  await assert.rejects(
    () =>
      fetchNotices({
        fetchImpl: async () => htmlRes("Service Unavailable", 503),
        sleepImpl: async () => {},
      }),
    /HTTP 503/
  );
});

test("fetchNotices throws on empty index with 0 listing paths", async () => {
  await assert.rejects(
    () =>
      fetchNotices({
        fetchImpl: async () => htmlRes("<html><body>No listings here</body></html>", 200),
        sleepImpl: async () => {},
      }),
    /0 Upbit listing paths/
  );
});

test("fetchNotices throws when all detail pages fail or return HTTP errors", async () => {
  const indexHtml = `
    <a href="/listings/upbit-spot-listing-sanc-2026-11-13/">SANC</a>
    <a href="/listings/upbit-spot-listing-wif-2026-05-06/">WIF</a>
  `;

  await assert.rejects(
    () =>
      fetchNotices({
        fetchImpl: async (url) => {
          if (url.endsWith("/latest-listings/upbit/")) return htmlRes(indexHtml, 200);
          return htmlRes("Error", 502);
        },
        sleepImpl: async () => {},
      }),
    /0 valid notices/
  );
});

test("validateNoticeArchive rejects high error fraction (>50%) for >=5 notices", () => {
  const mostlyBroken = [
    { ticker: "SANC", t: "2026-11-13T02:25:01Z" },
    { ticker: "WIF", t: "2026-05-06T05:00:00Z" },
    { path: "/a", error: "http_500" },
    { path: "/b", error: "http_500" },
    { path: "/c", error: "parse failed" },
  ];
  assert.throws(() => validateNoticeArchive(mostlyBroken, 5), /error rate too high/i);
});

test("fetchNotices parses valid archive pages and sorts ascending by timestamp", async () => {
  const indexHtml = `
    <a href="/listings/upbit-spot-listing-sanc-2026-11-13/">SANC</a>
    <a href="/listings/upbit-spot-listing-sanc-2026-11-13/">SANC dup</a>
    <a href="/listings/upbit-spot-listing-wif-2026-05-06/">WIF</a>
  `;
  assert.deepEqual(extractListingPaths(indexHtml), [
    "/listings/upbit-spot-listing-sanc-2026-11-13/",
    "/listings/upbit-spot-listing-wif-2026-05-06/",
  ]);

  const parsed = parseNoticePage(
    VALID_DETAIL_HTML("SANC", "November 13, 2026 02:25:01.362262"),
    "/listings/upbit-spot-listing-sanc-2026-11-13/"
  );
  assert.deepEqual(parsed, {
    ticker: "SANC",
    type: "Spot Listing",
    detected_utc: "November 13, 2026 02:25:01.362262 UTC",
    t: "2026-11-13T02:25:01Z",
    source: "https://cryptolisting.ws/listings/upbit-spot-listing-sanc-2026-11-13/",
  });

  const notices = await fetchNotices({
    fetchImpl: async (url) => {
      if (url.endsWith("/latest-listings/upbit/")) return htmlRes(indexHtml, 200);
      if (url.includes("sanc")) {
        return htmlRes(VALID_DETAIL_HTML("SANC", "November 13, 2026 02:25:01.362262"), 200);
      }
      return htmlRes(VALID_DETAIL_HTML("WIF", "May 6, 2026 05:00:00.100000"), 200);
    },
    sleepImpl: async () => {},
  });

  assert.equal(notices.length, 2);
  assert.equal(notices[0].ticker, "WIF");
  assert.equal(notices[0].t, "2026-05-06T05:00:00Z");
  assert.equal(notices[1].ticker, "SANC");
  assert.equal(notices[1].t, "2026-11-13T02:25:01Z");
});
