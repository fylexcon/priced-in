import { test } from "node:test";
import assert from "node:assert/strict";
import { buildHeadline } from "./headline.mjs";

const ev = (pre, post) => ({ returns: { pre_1h: pre, post_1h: post } });

test("buildHeadline counts paired events by which side moved more", () => {
  const h = buildHeadline([ev(1, 20), ev(-0.5, 30), ev(12, -8), ev(null, 4), ev(2, -2)]);
  assert.equal(h.pairs, 4);
  assert.equal(h.after, 2);
  assert.equal(h.before, 1, "ties count for neither side");
  assert.equal(h.events, 5);
  assert.match(h.claim, /^In 2 of 4 Upbit listings/);
  assert.match(h.shareText, /median \+1\.50% at the 1h cutoff before .* \+9\.00% at the 1h cutoff after\. 2 of 4 moved more after\./);
});

test("buildHeadline with no paired events says so", () => {
  const h = buildHeadline([ev(null, 3)]);
  assert.equal(h.pairs, 0);
  assert.match(h.claim, /No events with returns at both/);
});
