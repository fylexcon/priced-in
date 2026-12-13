import { test } from "node:test";
import assert from "node:assert/strict";
import {
  SETTLE_SECONDS,
  availableAfter,
  buildRunInfo,
  describeDataset,
  fetchNewNotices,
  formatUtc,
  handledNotices,
  mergeNotices,
  nextDailyRun,
  noticeSource,
  pendingRecord,
  planIncremental,
} from "./live.mjs";

const B = "https://cryptolisting.ws";
const notice = (ticker, t, extra = {}) => ({
  ticker,
  type: "Spot Listing",
  t,
  source: `${B}/listings/upbit-spot-listing-${ticker.toLowerCase()}-${t.slice(0, 10)}/`,
  ...extra,
});

test("noticeSource falls back to base + path for unparsed pages", () => {
  assert.equal(noticeSource({ path: "/listings/x/", error: "parse failed" }), `${B}/listings/x/`);
  assert.equal(noticeSource(notice("ABC", "2026-12-01T00:00:00Z")), `${B}/listings/upbit-spot-listing-abc-2026-12-01/`);
  assert.equal(noticeSource({}), null);
});

test("mergeNotices keeps existing records unchanged and appends only new ones", () => {
  const a = notice("AAA", "2026-12-01T00:00:00Z");
  const broken = { path: "/listings/upbit-spot-listing-up2-2026-05-13/", error: "parse failed" };
  const existing = [broken, a];
  const reparsed = notice("UP2", "2026-05-13T00:00:00Z", { source: `${B}/listings/upbit-spot-listing-up2-2026-05-13/` });
  const fresh = notice("BBB", "2026-12-11T00:00:00Z");
  const transient = { path: "/listings/upbit-spot-listing-ccc-2026-12-12/", error: "http_503" };
  const { notices, added } = mergeNotices(existing, [{ ...a, ticker: "CHANGED" }, reparsed, fresh, transient]);
  assert.deepEqual(added, [fresh]);
  assert.equal(notices.length, 3);
  assert.equal(notices[0], broken, "existing unparsed record kept as is");
  assert.equal(notices[1], a, "existing record object untouched");
  assert.equal(notices[2], fresh);
});

test("mergeNotices with nothing new returns the same records in the same order", () => {
  const existing = [{ path: "/x/", error: "parse failed" }, notice("AAA", "2026-12-01T00:00:00Z")];
  const { notices, added } = mergeNotices(existing, existing.map((n) => ({ ...n })));
  assert.equal(added.length, 0);
  assert.deepEqual(notices, existing);
});

test("fetchNewNotices only requests pages it does not have", async () => {
  const existing = [notice("AAA", "2026-12-01T00:00:00Z")];
  const requested = [];
  const page = (ticker, when) =>
    `<p>Upbit published a Spot Listing announcement for ${ticker}, detected by CryptoListing.ws on ${when} UTC.</p>`;
  const fetchImpl = async (url) => {
    requested.push(url);
    if (url.endsWith("/latest-listings/upbit/")) {
      return { ok: true, status: 200, text: async () =>
        '<a href="/listings/upbit-spot-listing-aaa-2026-12-01/">a</a><a href="/listings/upbit-spot-listing-bbb-2026-12-11/">b</a>' };
    }
    return { ok: true, status: 200, text: async () => page("BBB", "December 11, 2026 05:00:01.123456") };
  };
  const { added, notices } = await fetchNewNotices(existing, { fetchImpl, sleepImpl: async () => {} });
  assert.equal(requested.length, 2, "index + one new page");
  assert.equal(added.length, 1);
  assert.equal(added[0].ticker, "BBB");
  assert.equal(added[0].t, "2026-12-11T05:00:01Z");
  assert.equal(notices.length, 2);
});

test("fetchNewNotices rejects blocked, unavailable or unreadable pages before merging", async () => {
  for (const response of [new Response("blocked", { status: 403 }), new Response("challenge")]) {
    const fetchImpl = async url => url.endsWith("/latest-listings/upbit/")
      ? new Response('<a href="/listings/upbit-spot-listing-x-2026-12-01/">x</a>') : response;
    await assert.rejects(() => fetchNewNotices([], { fetchImpl }), /HTTP 403|readable/);
  }
  await assert.rejects(() => fetchNewNotices([], { fetchImpl: async () => new Response("challenge") }), /0 Upbit/);
});

test("fetchNewNotices refuses an index far smaller than the stored archive", async () => {
  const existing = Array.from({ length: 10 }, (_, i) => notice(`T${i}`, `2026-11-${String(10 + i)}T00:00:00Z`));
  const fetchImpl = async () => ({ ok: true, status: 200, text: async () => '<a href="/listings/upbit-spot-listing-x-2026-12-01/">x</a>' });
  await assert.rejects(() => fetchNewNotices(existing, { fetchImpl, sleepImpl: async () => {} }), /refusing to trust/);
});

test("availableAfter is T (whole second) plus the settle time", () => {
  assert.equal(availableAfter({ t: "2026-12-11T05:00:01Z" }), Date.parse("2026-12-11T05:00:01Z") / 1000 + SETTLE_SECONDS);
  assert.equal(availableAfter({}), null);
  assert.ok(SETTLE_SECONDS >= 6 * 3600 + 1800, "the 6h return needs T+6h candles plus slack");
});

test("handledNotices matches events and exclusions by URL or ticker + time", () => {
  const ev = notice("EVT", "2026-11-01T00:00:00Z");
  const isHandled = handledNotices(
    [{ symbol: "EVT", t: ev.t, notice_url: ev.source }],
    [{ ticker: "UP2", source: `${B}/listings/upbit-spot-listing-up2-2026-05-13/`, reason: "could not parse notice page" },
     { ticker: "EXC", t: "2026-11-02T00:00:00Z", reason: "stablecoin" }]
  );
  assert.equal(isHandled(ev), true);
  assert.equal(isHandled({ path: "/listings/upbit-spot-listing-up2-2026-05-13/", error: "parse failed" }), true);
  assert.equal(isHandled({ ticker: "exc", t: "2026-11-02T00:00:00Z" }), true);
  assert.equal(isHandled(notice("NEW", "2026-12-11T00:00:00Z")), false);
});

test("planIncremental reuses old decisions, keeps the repeat rule, and holds back fresh notices", () => {
  const old = notice("STRK", "2026-11-19T00:00:00Z");
  const repeat = notice("STRK", "2026-12-07T00:00:00Z");
  const oldExcluded = notice("USDX", "2026-11-20T00:00:00Z");
  const ready = notice("READY", "2026-12-11T00:00:00Z");
  const fresh = notice("FRESH", "2026-12-12T20:00:00Z");
  const newRepeat = notice("READY", "2026-12-12T21:00:00Z");
  const other = notice("FUT", "2026-12-12T22:00:00Z", { type: "Futures Listing" });
  const broken = { path: "/listings/upbit-spot-listing-z-2026-12-12/", error: "parse failed" };
  const isHandled = handledNotices(
    [{ symbol: "STRK", t: old.t, notice_url: old.source }],
    [{ ticker: "STRK", t: repeat.t, source: repeat.source, reason: "repeat" }, { ticker: "USDX", t: oldExcluded.t, reason: "stablecoin" }]
  );
  const now = Date.parse("2026-12-13T06:17:00Z") / 1000;
  const plan = planIncremental([broken, old, oldExcluded, repeat, ready, fresh, newRepeat, other], isHandled, now);
  assert.equal(plan.get(old), "handled");
  assert.equal(plan.get(repeat), "handled");
  assert.equal(plan.get(oldExcluded), "handled");
  assert.equal(plan.get(ready), "process");
  assert.equal(plan.get(fresh), "pending", "20:00 + 12h is after 06:17 next day");
  assert.equal(plan.get(newRepeat), "drop", "second notice for a ticker is decided without market data");
  assert.equal(plan.get(other), "drop");
  assert.equal(plan.get(broken), "drop");
});

test("planIncremental: an old ticker listed again later is still a repeat", () => {
  const old = notice("ABC", "2026-06-01T00:00:00Z");
  const again = notice("ABC", "2026-12-11T00:00:00Z");
  const isHandled = handledNotices([], [{ ticker: "ABC", t: old.t, reason: "Solana pool too thin" }]);
  const plan = planIncremental([old, again], isHandled, Date.parse("2026-12-13T00:00:00Z") / 1000);
  assert.equal(plan.get(again), "drop");
});

test("pendingRecord states when the notice becomes available", () => {
  const p = pendingRecord(notice("NEW", "2026-12-12T20:00:00Z"), "waiting");
  assert.equal(p.available_after, "2026-12-13T08:00:00Z");
  assert.equal(p.ticker, "NEW");
  assert.equal(p.reason, "waiting");
  assert.equal(p.status, "waiting");
  assert.equal(pendingRecord(notice("NEW", "2026-12-12T20:00:00Z"), "failed", "retry").status, "retry");
});

test("nextDailyRun picks the next 06:17 UTC strictly after the build", () => {
  assert.equal(nextDailyRun("2026-12-13T06:20:00Z"), "2026-12-14T06:17:00Z");
  assert.equal(nextDailyRun("2026-12-13T05:00:00Z"), "2026-12-13T06:17:00Z");
  assert.equal(nextDailyRun("2026-12-31T23:00:00Z"), "2027-01-01T06:17:00Z");
  assert.equal(nextDailyRun("nope"), null);
});

test("formatUtc", () => {
  assert.equal(formatUtc("2026-12-10T07:28:34.792Z"), "10 Dec 2026, 07:28 UTC");
  assert.equal(formatUtc("2026-12-10T07:28:34.792Z", { time: false }), "10 Dec 2026");
});

const baseline = { built_at: "2026-12-10T07:28:34.792Z", notice_count: 109, excluded_count: 94, included: ["a", "b"] };

test("describeDataset: a local build never claims a daily cadence", () => {
  const d = describeDataset({ built_at: "2026-12-13T00:20:00Z", notice_count: 109, excluded_count: 94, included: ["a", "b"], baseline, run: { automated: false } });
  assert.equal(d.daily, false);
  assert.equal(d.nextRunText, null);
  assert.equal(d.newNotices, 0);
  assert.deepEqual(d.newEvents, []);
  assert.equal(d.baselineDateText, "10 Dec");
  assert.equal(d.builtAtText, "13 Dec 2026, 00:20 UTC");
});

test("describeDataset: an automated build reports new events, exclusions and pending notices", () => {
  const d = describeDataset({
    built_at: "2026-12-14T06:21:00Z", notice_count: 112, excluded_count: 95, included: ["a", "b", "c"], baseline,
    run: { automated: true, trigger: "schedule" },
    pending: [{ ticker: "NEW", available_after: "2026-12-14T19:00:00Z", reason: "waiting" }],
  });
  assert.equal(d.daily, true);
  assert.equal(d.nextRunText, "15 Dec 2026, 06:17 UTC");
  assert.equal(d.newNotices, 3);
  assert.deepEqual(d.newEvents, ["c"]);
  assert.equal(d.newExcluded, 1);
  assert.equal(d.pending[0].availableAfterText, "14 Dec 2026, 19:00 UTC");
});

test("manual Actions runs do not imply a scheduled run, and pending notices are not screened", () => {
  const status = describeDataset({
    run: { automated: true, trigger: "workflow_dispatch" },
    notice_count: 4, included: ["one"], excluded_count: 2, pending: [{ ticker: "NEW" }],
  });
  assert.equal(status.automated, true);
  assert.equal(status.daily, false);
  assert.equal(status.screened, 3);
});

test("describeDataset without a baseline or run metadata stays valid and reports manual build", () => {
  const d = describeDataset({ built_at: "2026-12-10T07:28:34.792Z", notice_count: 109, included: ["a"] });
  assert.equal(d.newNotices, 0);
  assert.equal(d.baselineDateText, null);
  assert.equal(d.daily, false);
  assert.equal(d.automated, false);
  assert.equal(d.buildSource, "manual");
});

test("buildRunInfo and describeDataset distinguish scheduled rebuilds from manual builds via DATA_BUILD_SOURCE", () => {
  assert.deepEqual(buildRunInfo("incremental", {}), {
    mode: "incremental",
    automated: false,
    trigger: "local",
    source: "manual",
  });
  assert.deepEqual(
    buildRunInfo("incremental", { GITHUB_ACTIONS: "true", GITHUB_EVENT_NAME: "workflow_dispatch", DATA_BUILD_SOURCE: "manual" }),
    { mode: "incremental", automated: true, trigger: "workflow_dispatch", source: "manual" }
  );
  const scheduledRun = buildRunInfo("incremental", {
    GITHUB_ACTIONS: "true",
    GITHUB_EVENT_NAME: "schedule",
    DATA_BUILD_SOURCE: "scheduled",
  });
  assert.deepEqual(scheduledRun, { mode: "incremental", automated: true, trigger: "schedule", source: "scheduled" });

  const scheduledStatus = describeDataset({ built_at: "2026-12-14T06:21:00Z", run: scheduledRun });
  assert.equal(scheduledStatus.daily, true);
  assert.equal(scheduledStatus.buildSource, "scheduled");
  assert.equal(scheduledStatus.nextRunText, "15 Dec 2026, 06:17 UTC");

  assert.equal(buildRunInfo("incremental", { DATA_BUILD_SOURCE: "scheduled" }).source, "manual");
  assert.equal(
    buildRunInfo("incremental", { GITHUB_ACTIONS: "true", GITHUB_EVENT_NAME: "workflow_dispatch", DATA_BUILD_SOURCE: "scheduled" }).source,
    "manual"
  );
  assert.equal(
    describeDataset({ built_at: "2026-12-14T06:21:00Z", run: { mode: "incremental", automated: false, trigger: "local", source: "scheduled" } }).daily,
    false
  );

  const manualOverride = describeDataset({
    built_at: "2026-12-14T06:21:00Z",
    run: { mode: "incremental", automated: true, trigger: "schedule", source: "manual" },
  });
  assert.equal(manualOverride.daily, false);
  assert.equal(manualOverride.buildSource, "manual");
});
