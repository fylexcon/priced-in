import { test } from "node:test";
import assert from "node:assert/strict";
import { priceAt, pct, eventReturns, splitTrades } from "./returns.mjs";

const T = 1794536701; // SANC notice, 2026-11-13T02:25:01Z

test("priceAt uses only completed candles", () => {
  const c = [[T - 600, 1, 1, 1, 1.0, 0], [T - 300, 1, 1, 1, 2.0, 0], [T, 2, 9, 2, 9.0, 0]];
  // the candle opened at T-300 ends at T (<= cut): it counts; the candle opened at T must not
  assert.equal(priceAt(c, T), 2.0);
  assert.equal(priceAt(c, T - 1), 1.0); // T-300 candle not complete yet at T-1
});

test("priceAt returns null when stale", () => {
  assert.equal(priceAt([[T - 7200, 1, 1, 1, 1, 0]], T, 300, 1800), null);
});

test("pct is signed and null-safe", () => {
  assert.equal(pct(0.04363, 0.10761), 146.64);
  assert.equal(pct(2, 1), -50);
  assert.equal(pct(null, 1), null);
});

test("SANC hand check: +146.6% one hour after the notice", () => {
  // real closes: 02:10 candle 0.04363 (last before T, no trades 02:15-02:25), 03:20 candle 0.10761
  const c = [[T - 901, 0, 0, 0, 0.04363, 0], [T + 3600 - 301, 0, 0, 0, 0.10761, 0]];
  const r = eventReturns(c, T);
  assert.equal(r.price_before, 0.04363);
  assert.equal(r.post_1h, 146.64);
});

test("splitTrades: window is [T-1h, T), legs merge per tx, first buy at T counts as after", () => {
  const tr = [
    { ts: T - 10, kind: "buy", usd: 5, wallet: "A", tx: "x1" },
    { ts: T - 10, kind: "buy", usd: 7, wallet: "A", tx: "x1" }, // second pool leg, same tx
    { ts: T - 3700, kind: "buy", usd: 100, wallet: "B", tx: "x0" }, // outside window
    { ts: T, kind: "buy", usd: 32519, wallet: "C", tx: "x2" },
    { ts: T - 5, kind: "sell", usd: 1, wallet: "D", tx: "x3" },
  ];
  const s = splitTrades(tr, T);
  assert.equal(s.pre_trades, 2);
  assert.equal(s.pre_buys, 1);
  assert.equal(s.pre_buy_usd, 12);
  assert.deepEqual(s.pre_buyers.map((w) => [w.wallet, w.usd]), [["A", 12]]);
  assert.equal(s.first_buy_after.seconds, 0);
  assert.equal(s.first_buy_after.tx, "x2");
  assert.deepEqual(s.first_minute, { buys: 1, usd: 32519, same_second_usd: 32519 });
});
