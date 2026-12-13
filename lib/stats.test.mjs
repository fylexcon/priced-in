import { test } from "node:test";
import assert from "node:assert/strict";
import { signTest, bootstrapMedianCI, median, pairedInference } from "./stats.mjs";

test("sign test matches exact binomial tails", () => {
  const r = signTest(12, 2); // P[X>=12 | n=14] = (91+14+1)/16384
  assert.ok(Math.abs(r.oneSided - 106 / 16384) < 1e-12);
  assert.ok(Math.abs(r.twoSided - 212 / 16384) < 1e-12);
  assert.equal(signTest(7, 7).twoSided, 1);
  assert.equal(signTest(0, 0).twoSided, null);
});

test("median handles odd, even and missing values", () => {
  assert.equal(median([3, 1, 2]), 2);
  assert.equal(median([4, 1, 3, 2]), 2.5);
  assert.equal(median([null, 5]), 5);
  assert.equal(median([]), null);
});

test("bootstrap interval is deterministic and brackets the median", () => {
  const v = [1, 2, 3, 4, 5, 6, 7, 8, 9, 50];
  const a = bootstrapMedianCI(v), b = bootstrapMedianCI(v);
  assert.deepEqual(a, b);
  assert.ok(a.low <= a.median && a.median <= a.high);
  assert.equal(bootstrapMedianCI([1, 2]).low, null);
});

test("paired inference counts by size and drops ties", () => {
  const ev = (pre, post) => ({ returns: { pre_1h: pre, post_1h: post } });
  const r = pairedInference([ev(1, -5), ev(-4, 2), ev(3, 3), ev(null, 9)]);
  assert.equal(r.pairs, 3);
  assert.equal(r.after, 1);
  assert.equal(r.before, 1);
  assert.equal(r.sign.n, 2);
});
