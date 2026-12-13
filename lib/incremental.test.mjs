import { test } from "node:test";
import assert from "node:assert/strict";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";

// Exercise the real CLI in a disposable dataset, with a fixed clock and no external calls.
function fixture(t) {
  const dir = mkdtempSync(join(tmpdir(), "priced-in-update-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  for (const sub of ["scripts", "lib", "data/events"]) mkdirSync(join(dir, sub), { recursive: true });
  for (const file of ["scripts/build-events", "lib/live", "lib/notices", "lib/returns", "lib/snapshot", "lib/pipeline"]) {
    copyFileSync(new URL(`../${file}.mjs`, import.meta.url), join(dir, file + ".mjs"));
  }
  const save = (name, data) => writeFileSync(join(dir, "data", name + ".json"), JSON.stringify(data));
  const read = name => JSON.parse(readFileSync(join(dir, "data", name + ".json"), "utf8"));
  const notice = ticker => ({
    ticker, type: "Spot Listing", t: "2026-12-01T00:00:00Z",
    source: "https://cryptolisting.ws/listings/upbit-spot-listing-" + ticker.toLowerCase() + "-2026-12-01/",
  });
  const old = ["ZZZ", "BBB", "XXX"].map(notice);
  save("notices.upbit", old);
  for (const n of old.slice(0, 2)) {
    save("events/" + n.ticker, { slug: n.ticker, symbol: n.ticker, t: n.t, notice_url: n.source });
  }
  save("exclusions", { rules: {}, excluded: [{ ...old[2], reason: "stablecoin" }] });
  save("snapshot", { complete: true, included: ["ZZZ", "BBB"], notice_count: 3, excluded_count: 1, built_at: "2026-12-02T00:00:00Z" });
  writeFileSync(join(dir, "mock.mjs"), `
    const T = Date.parse("2026-12-10T00:00:00Z") / 1000;
    Date.now = () => (T + Number(process.env.AGE) * 3600) * 1000;
    const mode = process.env.MODE;
    const json = Response.json;
    globalThis.fetch = async url => {
      if (url.endsWith("/latest-listings/upbit/")) {
        return new Response(['zzz', 'bbb', 'xxx', 'aaa'].map(s =>
          '<a href="/listings/upbit-spot-listing-' + s + (s === 'aaa' ? '-2026-12-10/' : '-2026-12-01/') + '">').join(''));
      }
      if (url.endsWith("aaa-2026-12-10/")) return new Response(
        "Upbit published a Spot Listing announcement for AAA, detected by CryptoListing.ws on December 10, 2026 00:00:00.123456 UTC"
      );
      if (mode === "fatal") return new Response("private-key", { status: 401 });
      if (url.includes("coins/list")) return json([{ id: "aaa", symbol: "aaa", platforms: mode === "mint" ? {} : { solana: "mint" } }]);
      if (url.includes("/aaa/tickers")) return mode === "error" ? new Response("private-key", { status: 403 }) :
        json({ tickers: mode === "market" ? [] : [{ base: "AAA" }] });
      if (url.includes("/coins/aaa?")) return json({ id: "aaa", categories: [] });
      if (url.includes("/mint/pools")) return json({data:[{attributes:{address:"pool"}}]});
      if (url.includes("/ohlcv/")) return json({data:{attributes:{ohlcv_list:[[T-3600,1,1,1,1,2000],[T-300,1,1,1,1,1000]]}}});
      if (url.includes("/trades/range")) return json({data:[]});
      throw Error("Unexpected request");
    };
  `);
  const run = (mode, age, expected = 0, extraEnv = {}) => {
    const result = spawnSync(process.execPath, ["--import", "./mock.mjs", "scripts/build-events.mjs", "--incremental", "--merge"], {
      cwd: dir, encoding: "utf8",
      env: { ...process.env, AGE: String(age), MODE: mode, COINGECKO_API_KEY: mode === "keyless" ? "" : "private-key", ...extraEnv },
    });
    assert.doesNotMatch(result.stdout + result.stderr, /private-key/);
    assert.equal(result.status, expected, result.stdout + result.stderr);
    return read("snapshot");
  };
  return { run, read };
}

test("incremental failure stages no archive writes, missing key and request failures stay pending", t => {
  const { run, read } = fixture(t);
  const original = read("snapshot");
  assert.deepEqual(run("fatal", 80, 1), original);
  assert.equal(read("notices.upbit").length, 3);
  assert.match(run("keyless", 80).pending[0].reason, /COINGECKO_API_KEY/);
  assert.match(run("error", 81).pending[0].reason, /tickers/);
  assert.equal(read("exclusions").excluded.length, 1);
});

test("incremental retries a missing mint and market, then appends a recovered event without reordering or rescreening", t => {
  const { run, read } = fixture(t);
  const original = read("events/ZZZ");
  const exclusions = read("exclusions");
  assert.equal(run("fatal", 11).pending[0].status, "waiting");
  assert.match(run("mint", 12).pending[0].reason, /Solana mint/);
  assert.match(run("market", 71).pending[0].reason, /no Upbit market/);
  const recovered = run("ok", 72, 0, { DATA_BUILD_SOURCE: "scheduled", GITHUB_ACTIONS: "true", GITHUB_EVENT_NAME: "schedule" });
  assert.equal(recovered.run.source, "scheduled");
  assert.deepEqual(recovered.pending, []);
  assert.deepEqual(recovered.included, ["ZZZ", "BBB", "aaa-upbit-2026-12-10"]);
  const localRun = run("fatal", 96, 0, { DATA_BUILD_SOURCE: "", GITHUB_ACTIONS: "", GITHUB_EVENT_NAME: "" });
  assert.equal(localRun.run.source, "manual");
  assert.deepEqual(localRun.included, recovered.included);
  assert.deepEqual(read("events/ZZZ"), original);
  assert.deepEqual(read("exclusions"), exclusions);
});

for (const mode of ["mint", "market"]) {
  test(`missing ${mode} excluded only on a successful check at or after 72h`, t => {
    const { run, read } = fixture(t);
    const original = read("exclusions").excluded;
    assert.equal(run(mode, 71).pending.length, 1);
    assert.equal(run(mode, 72).excluded_count, 2);
    assert.equal(run("fatal", 96).pending.length, 0);
    assert.deepEqual(read("exclusions").excluded.slice(0, 1), original);
  });
}
