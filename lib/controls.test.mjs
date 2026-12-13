import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { controlReturns, computeControls } from "./controls.mjs";
import { loadSnapshotEvents } from "./snapshot.mjs";

const T = Date.UTC(2026, 10, 13, 2, 25) / 1000;
const bar = (hours, price, age = 0) => [T + hours * 3600 - 300 - age, price, price, price, price, 1];
const sample = (candles) => ({ t: new Date(T * 1000).toISOString(), candles });

test("controls stop two hours before T and use only completed closes, newest window first", () => {
  const candles = [bar(-4, 100), bar(-3, 101), bar(-2, 104), bar(-2, 999, -300), bar(-1, 600), bar(0, 500)];
  assert.deepEqual(controlReturns(candles.reverse(), T), [2.97, 1]);
  assert.deepEqual(controlReturns([], T), []);
});

test("the 30-minute limit is inclusive and a missing cutoff breaks both adjacent windows", () => {
  const candles = [bar(-6, 50), bar(-5, 40), bar(-4, 25, 2100), bar(-3, 20, 1800), bar(-2, 21)];
  assert.deepEqual(controlReturns(candles, T), [5, -20]);
  assert.deepEqual(controlReturns(candles, T + 1), [-20]);
});

test("ten controls suffice without a pre return, ties at p95 do not exceed it", () => {
  const history = Array.from({ length: 10 }, (_, i) => bar(-12 + i, 100));
  const { rows: [row], absolute, signed, medianAbsoluteAfter } = computeControls([
    sample([...history, bar(-2, 110), bar(0, 100), bar(1, 90)]),
  ]);
  assert.equal(row.count, 10);
  assert.equal(row.absolute.percentile, 90);
  assert.equal(row.signed.percentile, 0);
  assert.deepEqual(absolute, { above90: 1, above95: 0 });
  assert.deepEqual(signed, { above90: 0, above95: 0 });
  assert.equal(medianAbsoluteAfter, 10);
});

test("insufficient history and missing after returns contribute to neither median", () => {
  const history = Array.from({ length: 11 }, (_, i) => bar(-12 + i, 100));
  const result = computeControls([
    sample([...history.slice(1), bar(0, 100), bar(1, 120)]),
    sample([...history, bar(0, 100)]),
  ]);
  assert.deepEqual(result.excluded.map(e => [e.count, e.reason]), [[9, "too few controls"], [10, "missing after return"]]);
  assert.equal(result.rows.length, 0);
  assert.equal(result.windows, 0);
  assert.equal(result.medianAbsoluteAfter, null);
  assert.equal(result.medianAbsoluteControl, null);
});

test("original 15 listings have 330 controls, including BMT despite its missing before return", () => {
  const snapshot = JSON.parse(readFileSync("data/snapshot.json", "utf8"));
  const events = loadSnapshotEvents("data/events", "data/exclusions.json", "data/snapshot.json")
    .filter(event => snapshot.baseline.included.includes(event.slug));
  const result = computeControls(events);
  assert.deepEqual(result.excluded, []);
  assert.equal(result.rows.length, 15);
  assert.equal(result.windows, 330);
  assert.equal(result.medianAbsoluteControl, 0.63);
  assert.equal(result.medianAbsoluteAfter, 15.14);
  assert.deepEqual(result.signed, { above90: 14, above95: 13 });
  assert.deepEqual(result.absolute, { above90: 15, above95: 14 });
  for (const row of result.rows) {
    assert.equal(row.after, events.find(event => event.slug === row.slug).returns.post_1h);
    assert.equal(row.count, ({ ARX: 12, BMT: 14, SANC: 18, MPLX: 22 })[row.symbol] ?? 24);
    assert.equal(row.absolute.percentile, ({ BMT: 1300 / 14, USELESS: 2300 / 24 })[row.symbol] ?? 100);
    assert.equal(row.signed.percentile, row.symbol === "USELESS" ? 0 : row.absolute.percentile);
  }
});
