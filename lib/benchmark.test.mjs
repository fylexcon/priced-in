import { test } from "node:test";
import assert from "node:assert/strict";
import { benchmarkReturns, marketAdjusted, priceAtOrBefore } from "./benchmark.mjs";

const T = Date.parse("2026-06-23T02:00:01Z") / 1000;
const pts = (pairs) => pairs.map(([s, p]) => [s * 1000, p]);

test("priceAtOrBefore takes the last point at or before the time and rejects stale points", () => {
  const p = pts([[100, 1], [200, 2], [400, 4]]);
  assert.equal(priceAtOrBefore(p, 250), 2);
  assert.equal(priceAtOrBefore(p, 400), 4);
  assert.equal(priceAtOrBefore(p, 50), null);
  assert.equal(priceAtOrBefore(p, 1500, 600), null);
});

test("benchmarkReturns uses the closes of the candles the event used", () => {
  const atOpen = T - (T % 300) - 300; // last completed candle before T
  const event = { t: "2026-06-23T02:00:01Z", returns: { pre_1h: 7, post_1h: 30, candle_used: { at_t: atOpen, pre_1h: atOpen - 3600, post_1h: atOpen + 3600 } } };
  const p = pts([[atOpen + 300 - 3600, 100], [atOpen + 300, 110], [atOpen + 300 + 3600, 99]]);
  const b = benchmarkReturns(event, p);
  assert.equal(b.sol_pre_1h, 10);
  assert.equal(b.sol_post_1h, -10);
});

test("benchmarkReturns leaves a window empty when the event has no return there", () => {
  const event = { t: "2026-06-23T02:00:01Z", returns: { pre_1h: null, post_1h: 5 } };
  const p = pts([[T - 3600, 100], [T, 100], [T + 3600, 102]]);
  assert.deepEqual(benchmarkReturns(event, p), { sol_pre_1h: null, sol_post_1h: 2 });
});

test("marketAdjusted subtracts SOL's move and keeps events without a benchmark unpaired", () => {
  const events = [
    { slug: "a", returns: { pre_1h: 5, post_1h: 20 } },
    { slug: "b", returns: { pre_1h: 1, post_1h: 2 } },
  ];
  const out = marketAdjusted(events, { a: { sol_pre_1h: 2, sol_post_1h: -1 } });
  assert.deepEqual(out[0].returns, { pre_1h: 3, post_1h: 21 });
  assert.deepEqual(out[1].returns, { pre_1h: null, post_1h: null });
  assert.equal(events[0].returns.pre_1h, 5);
});
