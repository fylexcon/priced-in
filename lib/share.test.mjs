import { test } from "node:test";
import assert from "node:assert/strict";
import {
  buildEventCardAlt,
  buildEventMetadataDescription,
  buildEventUrl,
  buildMiniCandleChartModel,
  buildShareText,
  buildXIntentUrl,
  describeBaselineCandle,
  describeReturnWindow,
  formatAgeCompact,
  getEventCardPath,
  resolveSiteOrigin,
  returnCandleSpan,
} from "./share.mjs";

test("resolveSiteOrigin handles explicit URL, Vercel envs, localhost, and malformed input", () => {
  assert.equal(
    resolveSiteOrigin({ NEXT_PUBLIC_SITE_URL: "https://pricedin.xyz/" }),
    "https://pricedin.xyz"
  );
  assert.equal(
    resolveSiteOrigin({ NEXT_PUBLIC_SITE_URL: "pricedin.xyz" }),
    "https://pricedin.xyz"
  );
  assert.equal(
    resolveSiteOrigin({ VERCEL_PROJECT_PRODUCTION_URL: "priced-in.vercel.app" }),
    "https://priced-in.vercel.app"
  );
  assert.equal(
    resolveSiteOrigin({ VERCEL_URL: "priced-in-git-main.vercel.app" }),
    "https://priced-in-git-main.vercel.app"
  );
  assert.equal(resolveSiteOrigin({}), "http://localhost:3000");
  // Vercel production always uses the canonical domain, even when the project domain differs
  assert.equal(
    resolveSiteOrigin({ VERCEL_ENV: "production", VERCEL_PROJECT_PRODUCTION_URL: "longtail-analytics.vercel.app", VERCEL_URL: "x.vercel.app" }),
    "https://pricedin-app.vercel.app"
  );
  assert.equal(resolveSiteOrigin({ VERCEL_ENV: "preview", VERCEL_URL: "pr-1.vercel.app" }), "https://pr-1.vercel.app");
  assert.equal(resolveSiteOrigin({ VERCEL_ENV: "production", NEXT_PUBLIC_SITE_URL: "https://pricedin.xyz" }), "https://pricedin.xyz");
  assert.equal(resolveSiteOrigin({ PORT: "4321" }), "http://localhost:4321");
  assert.equal(
    resolveSiteOrigin({
      NEXT_PUBLIC_SITE_URL: "not a valid :// url",
      VERCEL_URL: "preview.vercel.app",
    }),
    "https://preview.vercel.app"
  );
  assert.equal(
    resolveSiteOrigin({ NEXT_PUBLIC_SITE_URL: "javascript:alert(1)" }),
    "http://localhost:3000"
  );
});

test("buildEventUrl and getEventCardPath encode slugs safely", () => {
  assert.equal(
    getEventCardPath("sanc-upbit-2026-11-13"),
    "/e/sanc-upbit-2026-11-13/opengraph-image"
  );
  assert.equal(
    buildEventUrl("sanc-upbit-2026-11-13", "https://priced-in.vercel.app/foo"),
    "https://priced-in.vercel.app/e/sanc-upbit-2026-11-13"
  );
});

test("formatAgeCompact formats zero, seconds, minutes+seconds, and hours+minutes", () => {
  assert.equal(formatAgeCompact(0), "0s");
  assert.equal(formatAgeCompact(45), "45s");
  assert.equal(formatAgeCompact(601), "10m 01s");
  assert.equal(formatAgeCompact(1081), "18m 01s");
  assert.equal(formatAgeCompact(3660), "1h 01m");
  assert.equal(formatAgeCompact(Number.NaN), "n/a");
});

test("describeBaselineCandle and describeReturnWindow compute exact SANC, WIF, and BMT windows", () => {
  const sanc = {
    t: "2026-11-13T02:25:01Z",
    returns: {
      candle_used: {
        at_t: 1794535800,
        pre_24h: 1794449700,
        pre_1h: 1794532500,
        post_1h: 1794540000,
        post_6h: 1794558000,
      },
    },
  };
  const sancBase = describeBaselineCandle(sanc);
  assert.equal(returnCandleSpan(sanc, "pre_1h").minutes, 55);
  assert.equal(returnCandleSpan(sanc, "post_1h").minutes, 70);
  assert.deepEqual(sancBase, {
    openSec: 1794535800,
    closeSec: 1794536100,
    closeUtc: "2026-11-13 02:15:00 UTC",
    closeHmUtc: "02:15 UTC",
    ageSec: 601,
    ageText: "10m 01s",
  });
  assert.equal(
    describeReturnWindow(sanc, "post_1h"),
    "02:15 → 03:25 UTC · base 10m 01s pre-T"
  );
  assert.equal(
    describeReturnWindow(sanc, "pre_1h"),
    "01:20 → 02:15 UTC · base 10m 01s pre-T"
  );

  const wif = {
    t: "2026-05-06T05:00:00Z",
    returns: {
      candle_used: {
        at_t: 1778043300,
        pre_1h: 1778039700,
        post_1h: 1778046900,
      },
    },
  };
  const wifBase = describeBaselineCandle(wif);
  assert.equal(wifBase.ageSec, 0);
  assert.equal(wifBase.ageText, "0s");
  assert.equal(wifBase.closeUtc, "2026-05-06 05:00:00 UTC");
  assert.equal(
    describeReturnWindow(wif, "post_1h"),
    "05:00 → 06:00 UTC · base 0s pre-T"
  );

  const bmt = {
    t: "2026-08-21T00:48:01Z",
    returns: {
      candle_used: {
        at_t: 1787271900,
        pre_24h: 1787186400,
        pre_1h: null,
        post_1h: 1787276400,
        post_6h: null,
      },
    },
  };
  const bmtBase = describeBaselineCandle(bmt);
  assert.equal(bmtBase.ageSec, 1081);
  assert.equal(bmtBase.ageText, "18m 01s");
  assert.equal(describeReturnWindow(bmt, "pre_1h"), "No completed candle");
  assert.equal(returnCandleSpan(bmt, "pre_1h"), null);
  // 24h window crosses a UTC day: both ends carry their date so it can't read as a 5-minute span
  assert.match(describeReturnWindow(sanc, "pre_24h"), /^11-12 02:20 → 11-13 02:15 UTC/);
  assert.equal(describeReturnWindow(bmt, "post_6h"), "No completed candle");
  assert.match(describeReturnWindow(bmt, "post_1h"), /base 18m 01s pre-T/);

  assert.equal(
    describeBaselineCandle({ t: "2026-08-21T00:48:01Z", returns: { candle_used: { at_t: null } } }),
    null
  );
});

test("buildEventMetadataDescription, buildShareText, and buildEventCardAlt use archive detection labels and baseline age", () => {
  const bmtLike = {
    symbol: "BMT",
    name: "Bubblemaps",
    exchange: "Upbit",
    t: "2026-08-21T00:48:01Z",
    returns: {
      price_before: 0.0166,
      pre_24h: -0.08,
      pre_1h: null,
      post_1h: 4.42,
      post_6h: null,
      candle_used: {
        at_t: 1787271900,
        pre_1h: null,
        post_1h: 1787276400,
      },
    },
    pre_hour: { trades: 39, buys: 4, buy_usd: 207, buyers: [] },
    notice_second: { buys: 5, usd: 517 },
  };

  const desc = buildEventMetadataDescription(bmtLike);
  assert.match(desc, /no completed 1h-before candle/i);
  assert.match(desc, /archive detection/i);
  assert.match(desc, /\+4\.42%/);
  assert.match(desc, /18m 01s before detection/);
  assert.match(desc, /Detection block second \(unorderable\): \$517 \(5 buys\)/);
  assert.doesNotMatch(desc, /Upbit's notice|official notice/i);

  const share = buildShareText(bmtLike);
  assert.match(share, /archive detected 2026-08-21 00:48:01 UTC/);
  assert.match(share, /1h cutoffs · n\/a before \| \+4\.42% after/);
  assert.match(share, /Baseline candle closed 18m 01s pre-T/);
  assert.match(share, /Detection sec \(unorderable\): \$517/);
  assert.doesNotMatch(share, /insider/i);

  const alt = buildEventCardAlt(bmtLike);
  assert.match(alt, /archive detection at 2026-08-21 00:48:01 UTC/);
  assert.match(alt, /one-hour cutoffs were n\/a before and \+4\.42% after/);
});

test("buildEventMetadataDescription omits detection-second clause when zero buys", () => {
  const blendLike = {
    symbol: "BLEND",
    exchange: "Upbit",
    t: "2026-04-29T02:23:31Z",
    returns: {
      price_before: 0.09,
      pre_24h: 1.27,
      pre_1h: -0.48,
      post_1h: 136.37,
      post_6h: 126.62,
    },
    notice_second: { buys: 0, usd: 0 },
  };

  const desc = buildEventMetadataDescription(blendLike);
  assert.match(desc, /one-hour cutoffs using completed 5m candles/);
  assert.match(desc, /-0\.48%/);
  assert.match(desc, /\+136\.37%/);
  assert.match(desc, /archive detection/i);
  assert.doesNotMatch(desc, /Detection block second/);
});

test("buildXIntentUrl encodes text and url cleanly", () => {
  const href = buildXIntentUrl(
    "SANC +146.67%",
    "http://localhost:3000/e/sanc-upbit-2026-11-13"
  );
  const parsed = new URL(href);
  assert.equal(parsed.origin, "https://x.com");
  assert.equal(parsed.pathname, "/intent/tweet");
  assert.equal(parsed.searchParams.get("text"), "SANC +146.67%");
  assert.equal(
    parsed.searchParams.get("url"),
    "http://localhost:3000/e/sanc-upbit-2026-11-13"
  );
});

test("buildMiniCandleChartModel preserves time gaps and handles sparse candles", () => {
  const T = Math.floor(Date.parse("2026-11-13T02:25:01Z") / 1000);
  const emptyModel = buildMiniCandleChartModel([], "2026-11-13T02:25:01Z");
  assert.equal(emptyModel.hasData, false);
  assert.equal(emptyModel.bars.length, 0);

  const model = buildMiniCandleChartModel(
    [
      [T - 3600, 1.0, 1.1, 0.9, 1.05, 100],
      [T + 300, 1.05, 2.0, 1.0, 1.9, 500],
    ],
    "2026-11-13T02:25:01Z",
    { width: 400, height: 100, padX: 0, padY: 0, windowSec: 7200 }
  );
  assert.equal(model.hasData, true);
  assert.equal(model.bars.length, 2);
  assert.equal(model.noticeX, 200);
  assert.equal(model.preBandLeft, 100);
  assert.equal(model.preBandWidth, 100);
  assert.equal(model.postBandLeft, 200);
  assert.equal(model.postBandWidth, 100);
  assert.ok(model.bars[0].xCenter < model.noticeX);
  assert.ok(model.bars[1].xCenter > model.noticeX);
});
