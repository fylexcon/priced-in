import { test } from "node:test";
import assert from "node:assert/strict";
import { closeSegments } from "./trace.mjs";

test("a new closing price starts at the end of its candle", () => {
  const samples = [{ time: 0, x: 15, y: 60 }, { time: 300, x: 21, y: 10 }];
  assert.equal(closeSegments(samples)[0].path, "M15 60 H21 V10");
});

test("missing candles leave a break and preserve isolated observations", () => {
  const before = { time: -601, x: 266, y: 170 };
  const after = { time: 299, x: 302, y: 92 };
  const result = closeSegments([before, after]);
  assert.deepEqual(result.map(s => s.path), ["M266 170", "M302 92"]);
  assert.deepEqual(closeSegments([]), []);
});
