import { ImageResponse } from "next/og";
import { getAllEvents, getEvent } from "@/lib/events";
import {
  formatChainName,
  formatCount,
  formatSignedPercent,
  formatUsd,
  formatUtcTimestampWithSeconds,
  returnTone,
  shortenAddress,
} from "@/lib/format";
import {
  buildMiniCandleChartModel,
  describeBaselineCandle,
  returnCandleSpan,
} from "@/lib/share.mjs";

export const alt = "Priced In — Upbit Solana listing share card";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";
export const dynamicParams = false;

export function generateStaticParams() {
  return getAllEvents().map((event) => ({ slug: event.slug }));
}

function toneColor(value: number | null | undefined): string {
  const tone = returnTone(value);
  if (tone === "pos") return "#78eeb9";
  if (tone === "neg") return "#ff8d9f";
  return "#ada2ba";
}

export default async function EventOpenGraphImage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const event = getEvent(slug);

  if (!event) {
    return new Response("Event not found", { status: 404 });
  }

  const noticeTs = formatUtcTimestampWithSeconds(event.t);
  const baseline = describeBaselineCandle(event);
  const before = returnCandleSpan(event, "pre_1h");
  const after = returnCandleSpan(event, "post_1h");
  const baselineNote = baseline
    ? `base closed ${baseline.ageText} pre-T`
    : "no completed baseline";
  const chartWidth = 492;
  const chartHeight = 166;
  const chartModel = buildMiniCandleChartModel(event.candles, event.t, {
    width: chartWidth,
    height: chartHeight,
    padX: 8,
    padY: 12,
    windowSec: 7200,
  });

  const preHourValue = event.pre_hour
    ? formatUsd(event.pre_hour.buy_usd)
    : "n/a";
  const preHourSub = event.pre_hour
    ? `${formatCount(event.pre_hour.buys)} buys in [T-1h, T)`
    : "Pre-hour window incomplete";

  const noticeSecValue = event.notice_second
    ? formatUsd(event.notice_second.usd)
    : "n/a";
  const noticeSecSub = event.notice_second
    ? `${formatCount(event.notice_second.buys)} buys in T block sec (unorderable)`
    : "Detection-second data unavailable";

  const firstMinValue = event.first_minute
    ? formatUsd(event.first_minute.usd)
    : "n/a";
  const firstMinCount = event.first_minute
    ? `${formatCount(event.first_minute.buys)} buys`
    : null;
  const firstBuySub = event.first_buy_after
    ? `1st in [T+1s, T+59s]: +${event.first_buy_after.seconds}s · tx ${shortenAddress(event.first_buy_after.tx, 5, 4)}`
    : event.first_minute
      ? "None observed in [T+1s, T+59s]"
      : "Detection-minute window incomplete";

  return new ImageResponse(
    (
      <div
        style={{
          width: "1200px",
          height: "630px",
          backgroundColor: "#0b0911",
          color: "#f8f5ff",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "34px 42px 30px",
          fontFamily: "sans-serif",
        }}
      >
        {/* Top bar: brand + verified notice timestamp */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            width: "100%",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                fontSize: "16px",
                fontWeight: 700,
                letterSpacing: "1.4px",
                textTransform: "uppercase",
                color: "#d7c4ff",
                backgroundColor: "#201830",
                border: "1px solid #433653",
                borderRadius: "999px",
                padding: "6px 14px",
              }}
            >
              PRICED IN
            </div>
            <div
              style={{
                display: "flex",
                fontSize: "18px",
                color: "#ada2ba",
              }}
            >
              {event.exchange} Spot Listing · Solana DEX
            </div>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "8px",
              backgroundColor: "#15111f",
              border: "1px solid #433653",
              borderRadius: "8px",
              padding: "7px 14px",
              fontSize: "16px",
              color: "#f8f5ff",
            }}
          >
            <div
              style={{
                display: "flex",
                width: "8px",
                height: "8px",
                borderRadius: "999px",
                backgroundColor: "#f59e0b",
              }}
            />
            <div style={{ display: "flex", color: "#fbbf24" }}>Detected T:</div>
            <div style={{ display: "flex", color: "#f8f5ff" }}>{noticeTs}</div>
          </div>
        </div>

        {/* Token title + pool pill */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            width: "100%",
          }}
        >
          <div style={{ display: "flex", alignItems: "baseline", gap: "14px" }}>
            <div
              style={{
                display: "flex",
                fontSize: "52px",
                fontWeight: 700,
                letterSpacing: "-1px",
                color: "#f8f5ff",
                lineHeight: 1.05,
              }}
            >
              {event.symbol}
            </div>
            <div
              style={{
                display: "flex",
                fontSize: "28px",
                color: "#ada2ba",
                lineHeight: 1.1,
              }}
            >
              {event.name}
            </div>
            {event.bridged ? (
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  fontSize: "15px",
                  color: "#fbbf24",
                  backgroundColor: "rgba(245, 158, 11, 0.14)",
                  border: "1px solid rgba(245, 158, 11, 0.35)",
                  borderRadius: "999px",
                  padding: "4px 12px",
                }}
              >
                bridged from {formatChainName(event.native_chain)}
              </div>
            ) : null}
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              fontSize: "16px",
              color: "#dcd3e7",
              backgroundColor: "#15111f",
              border: "1px solid #302640",
              borderRadius: "8px",
              padding: "7px 14px",
            }}
          >
            {event.pool.name} · {event.pool.dex}
          </div>
        </div>

        {/* Middle section: 2x2 Returns + Mini 5m Candle Chart */}
        <div
          style={{
            display: "flex",
            width: "100%",
            gap: "18px",
            height: "248px",
          }}
        >
          {/* Left: 4 signed window returns */}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              width: "574px",
              gap: "14px",
            }}
          >
            {/* One-hour cutoffs with actual close-to-close spans */}
            <div style={{ display: "flex", gap: "14px", flex: 1 }}>
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "space-between",
                  flex: 1,
                  backgroundColor: "#15111f",
                  border: "1px solid #302640",
                  borderTop: "3px solid #f59e0b",
                  borderRadius: "12px",
                  padding: "13px 18px",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "6px",
                    fontSize: "14px",
                    color: "#ada2ba",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      letterSpacing: "0.8px",
                      textTransform: "uppercase",
                    }}
                  >
                    1h Before
                  </div>
                  <div style={{ display: "flex", fontSize: "13px", color: "#ada2ba" }}>
                    {before ? `${before.minutes}m span` : "n/a"}
                  </div>
                </div>
                <div
                  style={{
                    display: "flex",
                    fontSize: "40px",
                    fontWeight: 700,
                    letterSpacing: "-1px",
                    color: toneColor(event.returns.pre_1h),
                    lineHeight: 1.05,
                  }}
                >
                  {formatSignedPercent(event.returns.pre_1h)}
                </div>
                <div
                  style={{
                    display: "flex",
                    fontSize: "12px",
                    color: "#ada2ba",
                  }}
                >
                  {baselineNote}
                </div>
              </div>

              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "space-between",
                  flex: 1,
                  backgroundColor: "#15111f",
                  border: "1px solid #302640",
                  borderTop: "3px solid #78eeb9",
                  borderRadius: "12px",
                  padding: "13px 18px",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "6px",
                    fontSize: "14px",
                    color: "#ada2ba",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      letterSpacing: "0.8px",
                      textTransform: "uppercase",
                    }}
                  >
                    1h After
                  </div>
                  <div style={{ display: "flex", fontSize: "13px", color: "#ada2ba" }}>
                    {after ? `${after.minutes}m span` : "n/a"}
                  </div>
                </div>
                <div
                  style={{
                    display: "flex",
                    fontSize: "40px",
                    fontWeight: 700,
                    letterSpacing: "-1px",
                    color: toneColor(event.returns.post_1h),
                    lineHeight: 1.05,
                  }}
                >
                  {formatSignedPercent(event.returns.post_1h)}
                </div>
                <div
                  style={{
                    display: "flex",
                    fontSize: "12px",
                    color: "#ada2ba",
                  }}
                >
                  {baselineNote}
                </div>
              </div>
            </div>

            {/* Secondary row: 24h before / 6h after */}
            <div style={{ display: "flex", gap: "14px", height: "102px" }}>
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "space-between",
                  flex: 1,
                  backgroundColor: "#15111f",
                  border: "1px solid #302640",
                  borderRadius: "12px",
                  padding: "14px 20px",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    fontSize: "14px",
                    letterSpacing: "0.8px",
                    textTransform: "uppercase",
                    color: "#ada2ba",
                  }}
                >
                  24h Before
                </div>
                <div
                  style={{
                    display: "flex",
                    fontSize: "32px",
                    fontWeight: 700,
                    letterSpacing: "-0.6px",
                    color: toneColor(event.returns.pre_24h),
                    lineHeight: 1.05,
                  }}
                >
                  {formatSignedPercent(event.returns.pre_24h)}
                </div>
              </div>

              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "space-between",
                  flex: 1,
                  backgroundColor: "#15111f",
                  border: "1px solid #302640",
                  borderRadius: "12px",
                  padding: "14px 20px",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    fontSize: "14px",
                    letterSpacing: "0.8px",
                    textTransform: "uppercase",
                    color: "#ada2ba",
                  }}
                >
                  6h After
                </div>
                <div
                  style={{
                    display: "flex",
                    fontSize: "32px",
                    fontWeight: 700,
                    letterSpacing: "-0.6px",
                    color: toneColor(event.returns.post_6h),
                    lineHeight: 1.05,
                  }}
                >
                  {formatSignedPercent(event.returns.post_6h)}
                </div>
              </div>
            </div>
          </div>

          {/* Right: 5m candle chart around T */}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              flex: 1,
              backgroundColor: "#15111f",
              border: "1px solid #302640",
              borderRadius: "12px",
              padding: "14px 16px 12px",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                fontSize: "13px",
              }}
            >
              <div style={{ display: "flex", color: "#ada2ba" }}>
                5m OHLC candles · [T-2h .. T+2h]
              </div>
              <div style={{ display: "flex", color: "#fbbf24" }}>
                | Detection T
              </div>
            </div>

            {chartModel.hasData ? (
              <div
                style={{
                  display: "flex",
                  width: "100%",
                  height: `${chartHeight}px`,
                  backgroundColor: "#100c18",
                  borderRadius: "8px",
                  border: "1px solid #1d2536",
                  overflow: "hidden",
                }}
              >
                <svg
                  width={chartWidth}
                  height={chartHeight}
                  viewBox={`0 0 ${chartWidth} ${chartHeight}`}
                >
                  {/* Shading marks nominal cutoffs */}
                  <rect
                    x={chartModel.preBandLeft}
                    y={0}
                    width={chartModel.preBandWidth}
                    height={chartHeight}
                    fill="#f59e0b"
                    fillOpacity={0.12}
                  />
                  <rect
                    x={chartModel.postBandLeft}
                    y={0}
                    width={chartModel.postBandWidth}
                    height={chartHeight}
                    fill="#78eeb9"
                    fillOpacity={0.1}
                  />

                  {/* Subtle horizontal guide lines */}
                  <line
                    x1={0}
                    y1={chartHeight * 0.25}
                    x2={chartWidth}
                    y2={chartHeight * 0.25}
                    stroke="#1c2434"
                    strokeWidth={1}
                  />
                  <line
                    x1={0}
                    y1={chartHeight * 0.5}
                    x2={chartWidth}
                    y2={chartHeight * 0.5}
                    stroke="#1c2434"
                    strokeWidth={1}
                  />
                  <line
                    x1={0}
                    y1={chartHeight * 0.75}
                    x2={chartWidth}
                    y2={chartHeight * 0.75}
                    stroke="#1c2434"
                    strokeWidth={1}
                  />

                  {/* Notice vertical line at T */}
                  <line
                    x1={chartModel.noticeX}
                    y1={0}
                    x2={chartModel.noticeX}
                    y2={chartHeight}
                    stroke="#f59e0b"
                    strokeWidth={2}
                    strokeDasharray="5 4"
                  />

                  {/* Actual 5m candles at exact timestamps (no interpolation across gaps) */}
                  {chartModel.bars.map((bar) => {
                    const color = bar.up ? "#78eeb9" : "#ff8d9f";
                    return (
                      <g key={bar.ts}>
                        <line
                          x1={bar.xCenter}
                          y1={bar.wickTop}
                          x2={bar.xCenter}
                          y2={bar.wickBottom}
                          stroke={color}
                          strokeWidth={1.5}
                        />
                        <rect
                          x={bar.xCenter - chartModel.barWidth / 2}
                          y={bar.bodyTop}
                          width={chartModel.barWidth}
                          height={bar.bodyHeight}
                          fill={color}
                          rx={1}
                        />
                      </g>
                    );
                  })}
                </svg>
              </div>
            ) : (
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  height: `${chartHeight}px`,
                  backgroundColor: "#100c18",
                  borderRadius: "8px",
                  border: "1px solid #1d2536",
                  fontSize: "16px",
                  color: "#ada2ba",
                }}
              >
                Insufficient candle data around T
              </div>
            )}

            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                fontSize: "12px",
                color: "#ada2ba",
                paddingLeft: "4px",
                paddingRight: "4px",
              }}
            >
              <div style={{ display: "flex" }}>-2h</div>
              <div style={{ display: "flex" }}>-1h</div>
              <div style={{ display: "flex", color: "#fbbf24" }}>T</div>
              <div style={{ display: "flex" }}>+1h</div>
              <div style={{ display: "flex" }}>+2h</div>
            </div>
          </div>
        </div>

        {/* Onchain activity & notice-second callout strip */}
        <div
          style={{
            display: "flex",
            width: "100%",
            backgroundColor: "#15111f",
            border: "1px solid #302640",
            borderLeft: "4px solid #f59e0b",
            borderRadius: "12px",
            padding: "16px 22px",
            gap: "24px",
          }}
        >
          {/* Col 1: Pre-hour buys */}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              flex: 1,
              gap: "4px",
              borderRight: "1px solid #302640",
              paddingRight: "18px",
            }}
          >
            <div
              style={{
                display: "flex",
                fontSize: "13px",
                textTransform: "uppercase",
                letterSpacing: "0.7px",
                color: "#ada2ba",
              }}
            >
              Pre-Hour Buys
            </div>
            <div
              style={{
                display: "flex",
                fontSize: "26px",
                fontWeight: 700,
                color: "#f8f5ff",
              }}
            >
              {preHourValue}
            </div>
            <div style={{ display: "flex", fontSize: "14px", color: "#ada2ba" }}>
              {preHourSub}
            </div>
          </div>

          {/* Col 2: Notice second (unorderable) */}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              flex: 1.15,
              gap: "4px",
              borderRight: "1px solid #302640",
              paddingRight: "18px",
            }}
          >
            <div
              style={{
                display: "flex",
                fontSize: "13px",
                textTransform: "uppercase",
                letterSpacing: "0.7px",
                color: "#fbbf24",
              }}
            >
              Detection Second (T)
            </div>
            <div
              style={{
                display: "flex",
                fontSize: "26px",
                fontWeight: 700,
                color: "#f8f5ff",
              }}
            >
              {noticeSecValue}
            </div>
            <div style={{ display: "flex", fontSize: "14px", color: "#ada2ba" }}>
              {noticeSecSub}
            </div>
          </div>

          {/* Col 3: First minute + first buy after T */}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              flex: 1.25,
              gap: "4px",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "6px",
                fontSize: "13px",
                color: "#ada2ba",
              }}
            >
                <div
                  style={{
                    display: "flex",
                    textTransform: "uppercase",
                    letterSpacing: "0.7px",
                  }}
                >
                  Detection Minute
                </div>
                <div style={{ display: "flex", fontSize: "12px", color: "#ada2ba" }}>
                  [T, T+60s)
                </div>
            </div>
            <div
              style={{
                display: "flex",
                alignItems: "baseline",
                gap: "10px",
              }}
            >
              <div
                style={{
                  display: "flex",
                  fontSize: "26px",
                  fontWeight: 700,
                  color: "#f8f5ff",
                }}
              >
                {firstMinValue}
              </div>
              {firstMinCount ? (
                <div
                  style={{
                    display: "flex",
                    fontSize: "15px",
                    color: "#dcd3e7",
                  }}
                >
                  {firstMinCount}
                </div>
              ) : null}
            </div>
            <div style={{ display: "flex", fontSize: "14px", color: "#ada2ba" }}>
              {firstBuySub}
            </div>
          </div>
        </div>

        {/* Footer: methodology caveat + CoinGecko attribution */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            width: "100%",
            borderTop: "1px solid #302640",
            paddingTop: "14px",
            fontSize: "15px",
          }}
        >
          <div style={{ display: "flex", color: "#ada2ba" }}>
            Buying before an announcement is not proof of prior knowledge.
          </div>
          <div style={{ display: "flex", color: "#dcd3e7" }}>
            Data by CoinGecko API
          </div>
        </div>
      </div>
    ),
    {
      ...size,
    }
  );
}
