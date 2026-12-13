import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  computeStats,
  isNoticeExcluded,
  loadSnapshotEvents,
  shouldPublishFullSnapshot,
} from "./snapshot.mjs";

test("computeStats computes both medians strictly on the same paired denominator", () => {
  const events = [
    { returns: { pre_1h: -1, post_1h: 20 }, first_minute: { usd: 100 } },
    { returns: { pre_1h: 1, post_1h: 40 }, first_minute: { usd: 200 } },
    // Unpaired: missing pre_1h; must NOT shift paired medianPost1h, but MUST appear in medianPost1hAll
    { returns: { pre_1h: null, post_1h: 2 }, first_minute: { usd: 50 } },
  ];

  const stats = computeStats(events);
  assert.equal(stats.count, 3);
  assert.equal(stats.comparableCount, 2);
  assert.equal(stats.pre1hCount, 2);
  assert.equal(stats.post1hCount, 3);
  assert.equal(stats.medianPre1h, 0);
  assert.equal(stats.medianPost1h, 30);
  assert.equal(stats.medianPost1hAll, 20);
  assert.equal(stats.movedMoreBefore, 0);
  assert.equal(stats.totalFirstMinuteUsd, 350);
});

test("the growing snapshot accounts for every notice on every exchange and preserves the original 15 events and medians", () => {
  const root = process.cwd();
  const events = loadSnapshotEvents(
    path.join(root, "data", "events"),
    path.join(root, "data", "exclusions.json"),
    path.join(root, "data", "snapshot.json")
  );
  const read = (file) => JSON.parse(fs.readFileSync(path.join(root, "data", file), "utf8"));
  const snapshot = read("snapshot.json");
  assert.equal(events.length, snapshot.included.length);
  const noticeFiles = fs.readdirSync(path.join(root, "data")).filter((f) => /^notices\.[a-z]+\.json$/.test(f));
  assert.ok(noticeFiles.includes("notices.upbit.json"));
  assert.equal(snapshot.notice_count, noticeFiles.reduce((n, f) => n + read(f).length, 0));
  assert.equal(snapshot.excluded_count, read("exclusions.json").excluded.length);
  assert.equal(snapshot.notice_count, events.length + snapshot.excluded_count + snapshot.pending.length);
  const stats = computeStats(events.filter(e => snapshot.baseline.included.includes(e.slug)));
  assert.equal(stats.count, 15);
  assert.equal(stats.comparableCount, 14);
  assert.equal(stats.pre1hCount, 14);
  assert.equal(stats.post1hCount, 15);
  assert.equal(Number(stats.medianPre1h.toFixed(2)), 0.17);
  assert.equal(Number(stats.medianPost1h.toFixed(2)), 24.6);
  assert.equal(Number(stats.medianPost1hAll.toFixed(2)), 15.14);
});

test("loadSnapshotEvents whitelists included slugs, ignores stale files, and drops exclusion-matching events", () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "priced-in-snap-"));
  try {
    const eventsDir = path.join(tmpDir, "events");
    fs.mkdirSync(eventsDir, { recursive: true });

    const evA = {
      slug: "alpha-upbit-2026-10-01",
      symbol: "ALPHA",
      t: "2026-10-01T01:00:00Z",
      notice_url: "https://cryptolisting.ws/listings/upbit-spot-listing-alpha-2026-10-01/",
      returns: { pre_1h: 1, post_1h: 10 },
    };
    const evB = {
      slug: "beta-upbit-2026-10-02",
      symbol: "BETA",
      t: "2026-10-02T01:00:00Z",
      notice_url: "https://cryptolisting.ws/listings/upbit-spot-listing-beta-2026-10-02/",
      returns: { pre_1h: 2, post_1h: 20 },
    };
    const evStale = {
      slug: "stale-upbit-2026-09-01",
      symbol: "STALE",
      t: "2026-09-01T01:00:00Z",
      notice_url: "https://cryptolisting.ws/listings/upbit-spot-listing-stale-2026-09-01/",
      returns: { pre_1h: 50, post_1h: 50 },
    };

    fs.writeFileSync(path.join(eventsDir, `${evA.slug}.json`), JSON.stringify(evA));
    fs.writeFileSync(path.join(eventsDir, `${evB.slug}.json`), JSON.stringify(evB));
    fs.writeFileSync(path.join(eventsDir, `${evStale.slug}.json`), JSON.stringify(evStale));

    const exclusionsPath = path.join(tmpDir, "exclusions.json");
    fs.writeFileSync(
      exclusionsPath,
      JSON.stringify({
        excluded: [
          {
            ticker: "BETA",
            t: "2026-10-02T01:00:00Z",
            source: "https://cryptolisting.ws/listings/upbit-spot-listing-beta-2026-10-02/",
            reason: "excluded in test",
          },
        ],
      })
    );

    const snapshotPath = path.join(tmpDir, "snapshot.json");
    fs.writeFileSync(
      snapshotPath,
      JSON.stringify({
        version: 1,
        complete: true,
        built_at: "2026-12-10T00:00:00Z",
        notice_count: 2,
        excluded_count: 1,
        included: [evA.slug, evB.slug],
      })
    );

    const loaded = loadSnapshotEvents(eventsDir, exclusionsPath, snapshotPath);
    assert.deepEqual(
      loaded.map((e) => e.slug),
      [evA.slug]
    );

    // Incomplete snapshot manifest must throw
    fs.writeFileSync(
      snapshotPath,
      JSON.stringify({ version: 1, complete: false, included: [evA.slug] })
    );
    assert.throws(() => loadSnapshotEvents(eventsDir, exclusionsPath, snapshotPath));

    // Missing listed event file must throw
    fs.writeFileSync(
      snapshotPath,
      JSON.stringify({ version: 1, complete: true, included: ["missing-slug"] })
    );
    assert.throws(() => loadSnapshotEvents(eventsDir, exclusionsPath, snapshotPath));
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("isNoticeExcluded matches by (symbol, t) or notice_url === source", () => {
  const exclusions = {
    excluded: [
      { ticker: "FOO", t: "2026-05-01T00:00:00Z", source: "https://example.com/foo" },
      { ticker: "BAR", t: "2026-05-02T00:00:00Z", source: "https://example.com/bar" },
    ],
  };

  assert.equal(
    isNoticeExcluded({ symbol: "foo", t: "2026-05-01T00:00:00Z", notice_url: "https://other" }, exclusions),
    true
  );
  assert.equal(
    isNoticeExcluded({ symbol: "OTHER", t: "2026-06-01T00:00:00Z", notice_url: "https://example.com/bar" }, exclusions),
    true
  );
  assert.equal(
    isNoticeExcluded({ symbol: "BAZ", t: "2026-06-01T00:00:00Z", notice_url: "https://example.com/baz" }, exclusions),
    false
  );
});

test("shouldPublishFullSnapshot rejects --only runs and any upstream/schema failures", () => {
  assert.equal(shouldPublishFullSnapshot({ only: false, failures: [] }), true);
  assert.equal(shouldPublishFullSnapshot({ only: true, failures: [] }), false);
  assert.equal(
    shouldPublishFullSnapshot({
      only: false,
      failures: [{ ticker: "SANC", step: "pools", error: "http_500", retryable: true }],
    }),
    false
  );
});
