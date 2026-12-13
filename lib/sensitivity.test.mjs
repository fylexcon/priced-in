import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { loadSnapshotEvents } from "./snapshot.mjs";
import { exactHourReturns, baselineSymmetricHourReturns } from "./returns.mjs";
import { computeExactHourSensitivity } from "./sensitivity.mjs";

const root = new URL("../", import.meta.url);
const T = 1794536701; // 2026-11-13T02:25:01Z (5m boundary at 02:25:00 = T - 1)
const grid = Math.floor(T / 300) * 300;
const bar = (open, close) => [open, close, close, close, close, 100];

test("exactHourReturns requires immediate 5-minute candles with zero staleness", () => {
  const exact = [bar(grid - 3900, 1.0), bar(grid - 300, 1.05), bar(grid + 3300, 1.26)];
  const r = exactHourReturns(exact, T);
  assert.equal(r.pre_1h, 5);
  assert.equal(r.post_1h, 20);
  assert.equal(r.candle_used.at_t - r.candle_used.pre_1h, 3600);
  assert.equal(r.candle_used.post_1h - r.candle_used.at_t, 3600);

  // Missing the immediate baseline candle drops both exact returns rather than falling back to stale candles.
  const staleBaseline = [bar(grid - 3900, 1.0), bar(grid - 900, 1.05), bar(grid + 3300, 1.26)];
  const rStale = exactHourReturns(staleBaseline, T);
  assert.equal(rStale.pre_1h, null);
  assert.equal(rStale.post_1h, null);
});

test("baselineSymmetricHourReturns centers exact 60m windows on a stale baseline close", () => {
  const baseOpen = grid - 900; // baseline closes 10m before grid
  const candles = [
    bar(baseOpen - 3600, 1.0),
    bar(baseOpen, 1.02),
    bar(baseOpen + 3600, 2.04),
  ];
  const r = baselineSymmetricHourReturns(candles, T);
  assert.equal(r.pre_1h, 2);
  assert.equal(r.post_1h, 100);
  assert.equal(r.candle_used.at_t - r.candle_used.pre_1h, 3600);
  assert.equal(r.candle_used.post_1h - r.candle_used.at_t, 3600);
});

test("computeExactHourSensitivity detects flipped events when symmetric windows reverse the larger move", () => {
  const baseOpen = grid - 900;
  const flipEvent = {
    slug: "flip-test",
    symbol: "FLIP",
    name: "Flip Token",
    t: new Date(T * 1000).toISOString(),
    candles: [
      // Baseline at baseOpen (10m stale): price 1.00
      // Stale headline pre (55m span: baseOpen - 3300): 0.98 -> +2.04%
      // Exact baseline-centered pre (60m span: baseOpen - 3600): 0.80 -> +25.00%
      // Stale headline post (70m span: baseOpen + 4200): 1.15 -> +15.00% (headline says AFTER)
      // Exact baseline-centered post (60m span: baseOpen + 3600): 1.05 -> +5.00% (exact says BEFORE -> FLIP)
      bar(baseOpen - 3600, 0.8),
      bar(baseOpen - 3300, 0.98),
      bar(baseOpen, 1.0),
      bar(baseOpen + 3600, 1.05),
      bar(baseOpen + 4200, 1.15),
    ],
  };
  const check = computeExactHourSensitivity([flipEvent]);
  assert.equal(check.strict.pairs, 0);
  assert.equal(check.strict.droppedFromHeadline.length, 1);
  assert.equal(check.strict.droppedFromHeadline[0].symbol, "FLIP");

  assert.equal(check.baselineCentered.pairs, 1);
  assert.equal(check.baselineCentered.after, 0);
  assert.equal(check.baselineCentered.before, 1);
  assert.equal(check.baselineCentered.flipped.length, 1);
  assert.equal(check.baselineCentered.flipped[0].symbol, "FLIP");
  assert.equal(check.baselineCentered.flipped[0].headlineSide, "after");
  assert.equal(check.baselineCentered.flipped[0].exactSide, "before");
});

test("committed baseline snapshot exact 60-minute sensitivity check matches stored candles", () => {
  const events = loadSnapshotEvents(
    fileURLToPath(new URL("data/events/", root)),
    fileURLToPath(new URL("data/exclusions.json", root)),
    fileURLToPath(new URL("data/snapshot.json", root))
  );
  const snapshot = JSON.parse(readFileSync(new URL("data/snapshot.json", root), "utf8"));
  const baselineEvents = events.filter((e) => snapshot.baseline.included.includes(e.slug));
  const { strict, baselineCentered } = computeExactHourSensitivity(baselineEvents);

  assert.equal(strict.after, 10);
  assert.equal(strict.pairs, 12);
  assert.deepEqual(strict.beforeSymbols, ["USELESS", "PRL"]);
  assert.deepEqual(strict.flipped, []);
  assert.deepEqual(
    strict.droppedFromHeadline.map((d) => d.symbol),
    ["SANC", "MPLX"]
  );
  assert.equal(strict.preText, "+0.54%");
  assert.equal(strict.postText, "+15.03%");

  assert.equal(baselineCentered.pairs, 13);
  assert.equal(baselineCentered.after, 11);
  assert.deepEqual(baselineCentered.beforeSymbols, ["USELESS", "PRL"]);
  assert.deepEqual(baselineCentered.flipped, []);
  assert.deepEqual(
    baselineCentered.droppedFromHeadline.map((d) => d.symbol),
    ["MPLX"]
  );
  const sanc = baselineCentered.recomputed.find((r) => r.symbol === "SANC");
  assert.ok(sanc);
  assert.equal(sanc.exactPre, -0.04);
  assert.equal(sanc.exactPost, 139.29);
  assert.equal(sanc.exactSide, "after");

  // Full growing snapshot invariants stay valid when new events are added.
  const full = computeExactHourSensitivity(events);
  assert.equal(full.strict.after + full.strict.before + full.strict.ties, full.strict.pairs);
  assert.equal(
    full.baselineCentered.after + full.baselineCentered.before + full.baselineCentered.ties,
    full.baselineCentered.pairs
  );
});
