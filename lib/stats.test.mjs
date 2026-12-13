import { test } from "node:test";
import assert from "node:assert/strict";
import { signTest, bootstrapMedianCI, median, pairedInference, placeboTest } from "./stats.mjs";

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

test("priorListings marks a token only when another exchange listed the same mint earlier", async () => {
  const { priorListings } = await import("./stats.mjs");
  const ev = (slug, exchange, mint, t) => ({ slug, exchange, mint, t, returns: { pre_1h: 1, post_1h: 2 } });
  const a = ev("a-upbit", "Upbit", "M1", "2026-01-01T00:00:00Z");
  const b = ev("a-bithumb", "Bithumb", "M1", "2026-02-01T00:00:00Z");
  const c = ev("c-bithumb", "Bithumb", "M2", "2026-01-01T00:00:00Z");
  const d = ev("c-upbit", "Upbit", "M2", "2026-03-01T00:00:00Z");
  const e = ev("e-bithumb", "Bithumb", "M3", "2026-01-01T00:00:00Z");
  const prior = priorListings([a, b, c, d, e]);
  assert.equal(prior.get("a-bithumb"), a);
  assert.equal(prior.get("c-upbit"), c);
  assert.equal(prior.has("a-upbit"), false);
  assert.equal(prior.has("e-bithumb"), false);
});

test("placeboTest: chance of a top-10% hour is (n + 1 - k) / (n + 1) per event, and p is the exact tail", () => {
  // n = 9 controls: k = ceil(8.1) = 9, chance 1/10 per event.
  const one = placeboTest([{ count: 9, below: 9 }]);
  assert.equal(one.hits, 1);
  assert.ok(Math.abs(one.expected - 0.1) < 1e-12);
  assert.ok(Math.abs(one.p - 0.1) < 1e-12);
  const two = placeboTest([{ count: 9, below: 9 }, { count: 9, below: 3 }]);
  assert.equal(two.hits, 1);
  assert.ok(Math.abs(two.p - (1 - 0.81)) < 1e-12);
  const none = placeboTest([{ count: 9, below: 0 }]);
  assert.equal(none.p, 1);
  assert.equal(placeboTest([]).p, null);
});
