import { test } from "node:test";
import assert from "node:assert/strict";
import { priceAt, pct, eventReturns, splitTrades, mergeLegs } from "./returns.mjs";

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

// legs: delta = signed amount of our token received by the trader, px = token USD price in that leg
const L = (ts, tx, wallet, delta, px = 1) => ({ ts, tx, wallet, delta, px });

test("splitTrades: window is [T0-1h, T0), legs net per tx, notice second is separate", () => {
  const tr = [
    L(T - 10, "x1", "A", 5), L(T - 10, "x1", "A", 7), // two pool legs of one buy
    L(T - 3700, "x0", "B", 100), // outside window
    L(T, "x2", "C", 32519), // same block second as the notice: order unknown
    L(T + 2, "x4", "E", 10), L(T + 2, "x5", "F", 40), // first block second after T: two buys, order unknown
    L(T - 5, "x3", "D", -1),
  ];
  const s = splitTrades(tr, T);
  assert.equal(s.pre_trades, 2);
  assert.equal(s.pre_buys, 1);
  assert.equal(s.pre_buy_usd, 12);
  assert.deepEqual(s.pre_buyers.map((w) => [w.wallet, w.usd]), [["A", 12]]);
  assert.deepEqual(s.notice_second, { buys: 1, usd: 32519 });
  assert.deepEqual(s.first_buy_after, { seconds: 2, buys: 2, usd: 50, tx: "x5", wallet: "F" });
  assert.deepEqual(s.first_minute, { buys: 3, usd: 32569, same_second_usd: 32519 });
});

test("mergeLegs: a round trip in one tx is flat, whatever the leg order (SANC 58aSCvGw case)", () => {
  const a = [L(T - 9, "rt", "W", 29299.964603973, 0.1146), L(T - 9, "rt", "W", -29299.964603973, 0.1145)];
  for (const legs of [a, [...a].reverse()]) {
    const [t] = mergeLegs(legs);
    assert.equal(t.kind, "flat");
    assert.equal(t.usd, 0);
  }
  const s = splitTrades(a, T);
  assert.equal(s.pre_buys, 0);
  assert.equal(s.pre_flat, 1);
});

test("mergeLegs: USD is net tokens x price; missing price gives null usd", () => {
  const [t] = mergeLegs([L(T, "p", "W", 10, 2), L(T, "p", "W", -4, 2)]);
  assert.equal(t.kind, "buy");
  assert.equal(t.usd, 12);
  assert.equal(mergeLegs([L(T, "q", "W", 3, null)])[0].usd, null);
});

test("splitTrades: sub-second T floors to the block second", () => {
  const Tf = T + 0.600616;
  const s = splitTrades([L(T, "a", "A", 1), L(T + 1, "b", "B", 1)], Tf);
  assert.equal(s.notice_second.buys, 1);
  assert.equal(s.first_buy_after.seconds, 1);
});
