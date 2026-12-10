// Pure share-card, origin, and mini-chart helpers for Priced In.
// Tested directly via `npm test` (lib/share.test.mjs) and imported by Next.js App Router.

function formatSignedPercent(value) {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return "n/a";
  }
  const sign = value > 0 ? "+" : value < 0 ? "-" : "";
  return `${sign}${Math.abs(value).toFixed(2)}%`;
}

function formatUsd(value) {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return "n/a";
  }
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(value);
}

function formatCount(value) {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return "n/a";
  }
  return new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 0,
  }).format(value);
}

function formatUtcTimestampWithSeconds(iso) {
  if (!iso) return "n/a";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }
  return date.toISOString().slice(0, 19).replace("T", " ") + " UTC";
}

function formatUtcHm(unixSec) {
  return new Date(unixSec * 1000).toISOString().slice(11, 16);
}

/**
 * Formats a non-negative duration in seconds compactly:
 * 0 -> "0s", <60 -> "<N>s", <3600 -> "<M>m <SS>s", >=3600 -> "<H>h <MM>m".
 */
export function formatAgeCompact(seconds) {
  if (typeof seconds !== "number" || !Number.isFinite(seconds)) {
    return "n/a";
  }
  const total = Math.max(0, Math.floor(seconds));
  if (total === 0) return "0s";
  if (total < 60) return `${total}s`;
  if (total < 3600) {
    const mins = Math.floor(total / 60);
    const secs = total % 60;
    return `${mins}m ${String(secs).padStart(2, "0")}s`;
  }
  const hours = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  return `${hours}h ${String(mins).padStart(2, "0")}m`;
}

/**
 * Describes the baseline completed 5-minute candle used at archive detection time T.
 * Returns null when `candle_used.at_t` is unavailable.
 */
export function describeBaselineCandle(event, step = 300) {
  const atT = event?.returns?.candle_used?.at_t;
  if (atT == null || typeof atT !== "number" || !Number.isFinite(atT)) {
    return null;
  }
  const tMs = Date.parse(event?.t);
  if (Number.isNaN(tMs)) {
    return null;
  }
  const openSec = atT;
  const closeSec = atT + step;
  const closeIso = new Date(closeSec * 1000).toISOString();
  const closeUtc = closeIso.slice(0, 19).replace("T", " ") + " UTC";
  const closeHmUtc = `${closeIso.slice(11, 16)} UTC`;
  const ageSec = Math.floor(tMs / 1000) - closeSec;
  const ageText = formatAgeCompact(ageSec);
  return {
    openSec,
    closeSec,
    closeUtc,
    closeHmUtc,
    ageSec,
    ageText,
  };
}

/**
 * Describes the completed-candle close span and baseline age for one of the four return windows.
 */
export function describeReturnWindow(event, key, step = 300) {
  const baseline = describeBaselineCandle(event, step);
  const otherOpen = event?.returns?.candle_used?.[key];
  if (
    !baseline ||
    otherOpen == null ||
    typeof otherOpen !== "number" ||
    !Number.isFinite(otherOpen)
  ) {
    return "No completed candle";
  }
  const otherCloseSec = otherOpen + step;
  const isPre = key === "pre_24h" || key === "pre_1h";
  const startSec = isPre ? otherCloseSec : baseline.closeSec;
  const endSec = isPre ? baseline.closeSec : otherCloseSec;
  // Across a UTC day boundary (always for the 24h window) a bare HH:MM range reads like minutes, so add the date.
  const day = (sec) => new Date(sec * 1000).toISOString().slice(5, 10);
  const withDay = day(startSec) !== day(endSec);
  const fmt = (sec) => (withDay ? `${day(sec)} ` : "") + formatUtcHm(sec);
  return `${fmt(startSec)} → ${fmt(endSec)} UTC · base ${baseline.ageText} pre-T`;
}

function normalizeOriginCandidate(raw) {
  if (!raw || typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  // Reject explicit non-http(s) schemes like javascript:, data:, file:, etc.
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed) && !/^https?:\/\//i.test(trimmed)) {
    return null;
  }
  const withProtocol = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;
  try {
    const parsed = new URL(withProtocol);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return null;
    }
    return parsed.origin;
  } catch {
    return null;
  }
}

/**
 * Resolves the site origin safely across explicit config, Vercel production/preview,
 * and localhost fallback.
 */
/** Canonical production origin. Other domains (e.g. the old longtail-analytics.vercel.app) still serve the site. */
export const CANONICAL_SITE_URL = "https://pricedin-app.vercel.app";

export function resolveSiteOrigin(env = process.env) {
  const explicit = normalizeOriginCandidate(env?.NEXT_PUBLIC_SITE_URL);
  if (explicit) return explicit;
  // Production deploys always advertise the canonical domain (metadataBase, OG, sitemap, share links).
  if (env?.VERCEL_ENV === "production") return CANONICAL_SITE_URL;
  const candidates = [
    env?.VERCEL_PROJECT_PRODUCTION_URL,
    env?.VERCEL_URL,
  ];
  for (const candidate of candidates) {
    const origin = normalizeOriginCandidate(candidate);
    if (origin) return origin;
  }

  const port =
    env?.PORT && /^\d+$/.test(String(env.PORT).trim())
      ? String(env.PORT).trim()
      : "3000";
  return `http://localhost:${port}`;
}

export function getEventPagePath(slug) {
  return `/e/${encodeURIComponent(slug)}`;
}

export function getEventCardPath(slug) {
  return `/e/${encodeURIComponent(slug)}/opengraph-image`;
}

export function buildEventUrl(slug, origin) {
  const safeOrigin = normalizeOriginCandidate(origin) ?? "http://localhost:3000";
  return `${safeOrigin}${getEventPagePath(slug)}`;
}

export function buildEventTitle(event) {
  return `${event.symbol} (${event.exchange}) — Priced In`;
}

export function buildEventCardAlt(event) {
  const ts = formatUtcTimestampWithSeconds(event.t);
  const pre = formatSignedPercent(event.returns.pre_1h);
  const post = formatSignedPercent(event.returns.post_1h);
  return `${event.symbol} (${event.name}) ${event.exchange} listing archive detection at ${ts}: 1h before ${pre}, 1h after ${post}.`;
}

export function buildEventMetadataDescription(event) {
  const pre = event.returns.pre_1h;
  const post = event.returns.post_1h;
  const ts = formatUtcTimestampWithSeconds(event.t);
  const baseline = describeBaselineCandle(event);

  let moveSummary;
  if (pre !== null && pre !== undefined && post !== null && post !== undefined) {
    moveSummary = `${event.symbol} moved ${formatSignedPercent(pre)} in the hour before ${event.exchange} listing archive detection (${ts}) and ${formatSignedPercent(post)} in the hour after.`;
  } else if ((pre === null || pre === undefined) && post !== null && post !== undefined) {
    moveSummary = `${event.symbol} had no completed 1h-before candle before ${event.exchange} listing archive detection (${ts}) and moved ${formatSignedPercent(post)} in the hour after.`;
  } else if (pre !== null && pre !== undefined && (post === null || post === undefined)) {
    moveSummary = `${event.symbol} moved ${formatSignedPercent(pre)} in the hour before ${event.exchange} listing archive detection (${ts}); 1h-after return is n/a.`;
  } else {
    moveSummary = `${event.symbol} Solana DEX price and onchain activity around ${event.exchange} listing archive detection (${ts}); 1h window returns are n/a.`;
  }

  const parts = [moveSummary];
  if (baseline) {
    parts.push(
      `Baseline 5m candle closed at ${baseline.closeHmUtc} (${baseline.ageText} before detection).`
    );
  }
  if (event.notice_second && event.notice_second.buys > 0) {
    parts.push(
      `Detection block second (unorderable): ${formatUsd(event.notice_second.usd)} (${formatCount(event.notice_second.buys)} buys).`
    );
  }
  return parts.join(" ");
}

export function buildShareText(event) {
  const ts = formatUtcTimestampWithSeconds(event.t);
  const pre = formatSignedPercent(event.returns.pre_1h);
  const post = formatSignedPercent(event.returns.post_1h);
  const baseline = describeBaselineCandle(event);

  const parts = [
    `${event.symbol} on ${event.exchange} (archive detected ${ts})`,
    `1h before: ${pre} | 1h after: ${post}`,
  ];

  if (baseline) {
    parts.push(`Baseline candle closed ${baseline.ageText} pre-T`);
  }
  if (event.pre_hour) {
    parts.push(
      `Pre-hour buys: ${formatUsd(event.pre_hour.buy_usd)} (${formatCount(event.pre_hour.buys)})`
    );
  }
  if (event.notice_second && event.notice_second.buys > 0) {
    parts.push(
      `Detection sec (unorderable): ${formatUsd(event.notice_second.usd)}`
    );
  }

  return parts.join(" — ");
}

export function buildXIntentUrl(text, url) {
  const params = new URLSearchParams();
  params.set("text", text);
  if (url) {
    params.set("url", url);
  }
  return `https://x.com/intent/tweet?${params.toString()}`;
}

/**
 * Projects 5-minute OHLC candles in [T - windowSec, T + windowSec] onto a fixed SVG coordinate box.
 * Candles are placed at their exact timestamps so missing intervals remain visible gaps (no interpolation).
 */
export function buildMiniCandleChartModel(candles, noticeTimeIso, options = {}) {
  const width = options.width ?? 480;
  const height = options.height ?? 168;
  const padX = options.padX ?? 10;
  const padY = options.padY ?? 12;
  const windowSec = options.windowSec ?? 7200; // ±2h around T

  const noticeMs = Date.parse(noticeTimeIso);
  const T = Number.isNaN(noticeMs) ? 0 : Math.floor(noticeMs / 1000);
  const startTs = T - windowSec;
  const endTs = T + windowSec;
  const spanTs = Math.max(1, endTs - startTs);
  const plotW = width - padX * 2;
  const plotH = height - padY * 2;

  const timeToX = (ts) => padX + ((ts - startTs) / spanTs) * plotW;

  const noticeX = timeToX(T);
  const preBandLeft = timeToX(T - 3600);
  const postBandRight = timeToX(T + 3600);
  const preBandWidth = Math.max(0, noticeX - preBandLeft);
  const postBandWidth = Math.max(0, postBandRight - noticeX);

  const visible = (Array.isArray(candles) ? candles : [])
    .filter(
      (c) =>
        Array.isArray(c) &&
        c.length >= 5 &&
        c[0] >= startTs &&
        c[0] + 300 <= endTs &&
        Number.isFinite(c[1]) &&
        Number.isFinite(c[2]) &&
        Number.isFinite(c[3]) &&
        Number.isFinite(c[4])
    )
    .sort((a, b) => a[0] - b[0]);

  if (visible.length < 2) {
    return {
      hasData: false,
      noticeX,
      preBandLeft,
      preBandWidth,
      postBandLeft: noticeX,
      postBandWidth,
      bars: [],
      barWidth: 6,
      minPrice: null,
      maxPrice: null,
    };
  }

  let minPrice = Infinity;
  let maxPrice = -Infinity;
  for (const c of visible) {
    if (c[3] < minPrice) minPrice = c[3];
    if (c[2] > maxPrice) maxPrice = c[2];
  }

  const priceSpan = maxPrice - minPrice;
  const safeMin = priceSpan > 0 ? minPrice : minPrice * 0.99;
  const safeMax = priceSpan > 0 ? maxPrice : maxPrice * 1.01 + 1e-12;
  const safeSpan = Math.max(1e-12, safeMax - safeMin);

  const priceToY = (price) =>
    padY + (1 - (price - safeMin) / safeSpan) * plotH;

  const slotWidth = (300 / spanTs) * plotW;
  const barWidth = Math.max(3, Math.min(8, Math.floor(slotWidth * 0.68)));

  const bars = visible.map((c) => {
    const [openTs, open, high, low, close] = c;
    const xCenter = timeToX(openTs + 150);
    const wickTop = priceToY(high);
    const wickBottom = priceToY(low);
    const openY = priceToY(open);
    const closeY = priceToY(close);
    const bodyTop = Math.min(openY, closeY);
    const bodyHeight = Math.max(2, Math.abs(closeY - openY));
    return {
      ts: openTs,
      xCenter,
      wickTop,
      wickBottom,
      bodyTop,
      bodyHeight,
      up: close >= open,
    };
  });

  return {
    hasData: true,
    noticeX,
    preBandLeft,
    preBandWidth,
    postBandLeft: noticeX,
    postBandWidth,
    bars,
    barWidth,
    minPrice,
    maxPrice,
  };
}
