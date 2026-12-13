import { test } from "node:test";
import assert from "node:assert/strict";
import { eventPath, medianPath } from "./path.mjs";

const T = 1_800_000_000; // a 5-minute boundary
const candles = (fn) => Array.from({ length: 49 }, (_, i) => { const open = T - 7200 - 300 + i * 300; const c = fn(open + 300); return [open, c, c, c, c, 1]; });

test("eventPath is 0% at T and measures every offset from the price at T", () => {
  const path = eventPath(candles((ts) => (ts <= T ? 100 : 120)), T);
  assert.equal(path.find((p) => p.m === 0).v, 0);
  assert.equal(path.find((p) => p.m === -60).v, 0);
  assert.ok(Math.abs(path.find((p) => p.m === 60).v - 20) < 1e-9);
});

test("medianPath takes the median across events and brackets it with a band", () => {
  const evs = [100, 110, 130].map((after) => ({ t: new Date(T * 1000).toISOString(), candles: candles((ts) => (ts <= T ? 100 : after)) }));
  const p = medianPath(evs, { iterations: 200 }).find((x) => x.m === 60);
  assert.ok(Math.abs(p.median - 10) < 1e-9);
  assert.ok(p.low <= p.median && p.high >= p.median);
  assert.equal(p.n, 3);
});
