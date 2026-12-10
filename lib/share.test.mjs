import { test } from "node:test";
import assert from "node:assert/strict";
import {
  buildEventCardAlt,
  buildEventMetadataDescription,
  buildEventUrl,
  buildMiniCandleChartModel,
  buildShareText,
  buildXIntentUrl,
  getEventCardPath,
  resolveSiteOrigin,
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

test("buildEventMetadataDescription and buildShareText handle missing returns and notice-second data accurately", () => {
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
    },
    pre_hour: { trades: 39, buys: 4, buy_usd: 207, buyers: [] },
    notice_second: { buys: 5, usd: 517 },
  };

  const desc = buildEventMetadataDescription(bmtLike);
  assert.match(desc, /no completed 1h-before candle/i);
  assert.match(desc, /\+4\.42%/);
  assert.match(desc, /Notice block second \(unorderable\): \$517 \(5 buys\)/);

  const share = buildShareText(bmtLike);
  assert.match(share, /1h before: n\/a/);
  assert.match(share, /1h after: \+4\.42%/);
  assert.match(share, /Notice sec \(unorderable\): \$517/);
  assert.doesNotMatch(share, /insider/i);

  const alt = buildEventCardAlt(bmtLike);
  assert.match(alt, /2026-08-21 00:48:01 UTC/);
  assert.match(alt, /1h before n\/a, 1h after \+4\.42%/);
});

test("buildEventMetadataDescription omits notice-second clause when zero buys", () => {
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
  assert.match(desc, /-0\.48%/);
  assert.match(desc, /\+136\.37%/);
  assert.doesNotMatch(desc, /Notice block second/);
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
