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
  if (tone === "pos") return "#204aea";
  if (tone === "neg") return "#b22c1a";
  return "#50617d";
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
          backgroundColor: "#f2f6ff",
          color: "#101e3a",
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
                color: "#1944d2",
                backgroundColor: "#e3ebff",
                border: "1px solid #9daec9",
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
                color: "#50617d",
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
              backgroundColor: "#ffffff",
              border: "1px solid #9daec9",
              borderRadius: "8px",
              padding: "7px 14px",
              fontSize: "16px",
              color: "#101e3a",
            }}
          >
            <div
              style={{
                display: "flex",
                width: "8px",
                height: "8px",
                borderRadius: "999px",
                backgroundColor: "#c43214",
              }}
            />
            <div style={{ display: "flex", color: "#ac301b" }}>Detected T:</div>
            <div style={{ display: "flex", color: "#101e3a" }}>{noticeTs}</div>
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
                color: "#101e3a",
                lineHeight: 1.05,
              }}
            >
              {event.symbol}
            </div>
            <div
              style={{
                display: "flex",
                fontSize: "28px",
                color: "#50617d",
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
                  color: "#ac301b",
                  backgroundColor: "rgba(216, 64, 32, 0.14)",
                  border: "1px solid rgba(216, 64, 32, 0.35)",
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
              color: "#334664",
              backgroundColor: "#ffffff",
              border: "1px solid #cbd5e7",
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
                  backgroundColor: "#ffffff",
                  border: "1px solid #cbd5e7",
                  borderTop: "3px solid #c43214",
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
                    color: "#50617d",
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
                  <div style={{ display: "flex", fontSize: "13px", color: "#50617d" }}>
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
                    color: "#50617d",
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
                  backgroundColor: "#ffffff",
                  border: "1px solid #cbd5e7",
                  borderTop: "3px solid #204aea",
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
                    color: "#50617d",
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
                  <div style={{ display: "flex", fontSize: "13px", color: "#50617d" }}>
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
                    color: "#50617d",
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
                  backgroundColor: "#ffffff",
                  border: "1px solid #cbd5e7",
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
                    color: "#50617d",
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
                  backgroundColor: "#ffffff",
                  border: "1px solid #cbd5e7",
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
                    color: "#50617d",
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
              backgroundColor: "#ffffff",
              border: "1px solid #cbd5e7",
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
              <div style={{ display: "flex", color: "#50617d" }}>
                5m OHLC candles · [T-2h .. T+2h]
              </div>
              <div style={{ display: "flex", color: "#ac301b" }}>
                | Detection T
              </div>
            </div>

            {chartModel.hasData ? (
              <div
                style={{
                  display: "flex",
                  width: "100%",
                  height: `${chartHeight}px`,
                  backgroundColor: "#ffffff",
                  borderRadius: "8px",
                  border: "1px solid #cbd5e7",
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
                    fill="#c43214"
                    fillOpacity={0.12}
                  />
                  <rect
                    x={chartModel.postBandLeft}
                    y={0}
                    width={chartModel.postBandWidth}
                    height={chartHeight}
                    fill="#204aea"
                    fillOpacity={0.1}
                  />

                  {/* Subtle horizontal guide lines */}
                  <line
                    x1={0}
                    y1={chartHeight * 0.25}
                    x2={chartWidth}
                    y2={chartHeight * 0.25}
                    stroke="#dde6f8"
                    strokeWidth={1}
                  />
                  <line
                    x1={0}
                    y1={chartHeight * 0.5}
                    x2={chartWidth}
                    y2={chartHeight * 0.5}
                    stroke="#dde6f8"
                    strokeWidth={1}
                  />
                  <line
                    x1={0}
                    y1={chartHeight * 0.75}
                    x2={chartWidth}
                    y2={chartHeight * 0.75}
                    stroke="#dde6f8"
                    strokeWidth={1}
                  />

                  {/* Notice vertical line at T */}
                  <line
                    x1={chartModel.noticeX}
                    y1={0}
                    x2={chartModel.noticeX}
                    y2={chartHeight}
                    stroke="#c43214"
                    strokeWidth={2}
                    strokeDasharray="5 4"
                  />

                  {/* Actual 5m candles at exact timestamps (no interpolation across gaps) */}
                  {chartModel.bars.map((bar) => {
                    const color = bar.up ? "#204aea" : "#b22c1a";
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
                  backgroundColor: "#ffffff",
                  borderRadius: "8px",
                  border: "1px solid #cbd5e7",
                  fontSize: "16px",
                  color: "#50617d",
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
                color: "#50617d",
                paddingLeft: "4px",
                paddingRight: "4px",
              }}
            >
              <div style={{ display: "flex" }}>-2h</div>
              <div style={{ display: "flex" }}>-1h</div>
              <div style={{ display: "flex", color: "#ac301b" }}>T</div>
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
            backgroundColor: "#ffffff",
            border: "1px solid #cbd5e7",
            borderLeft: "4px solid #c43214",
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
              borderRight: "1px solid #cbd5e7",
              paddingRight: "18px",
            }}
          >
            <div
              style={{
                display: "flex",
                fontSize: "13px",
                textTransform: "uppercase",
                letterSpacing: "0.7px",
                color: "#50617d",
              }}
            >
              Pre-Hour Buys
            </div>
            <div
              style={{
                display: "flex",
                fontSize: "26px",
                fontWeight: 700,
                color: "#101e3a",
              }}
            >
              {preHourValue}
            </div>
            <div style={{ display: "flex", fontSize: "14px", color: "#50617d" }}>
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
              borderRight: "1px solid #cbd5e7",
              paddingRight: "18px",
            }}
          >
            <div
              style={{
                display: "flex",
                fontSize: "13px",
                textTransform: "uppercase",
                letterSpacing: "0.7px",
                color: "#ac301b",
              }}
            >
              Detection Second (T)
            </div>
            <div
              style={{
                display: "flex",
                fontSize: "26px",
                fontWeight: 700,
                color: "#101e3a",
              }}
            >
              {noticeSecValue}
            </div>
            <div style={{ display: "flex", fontSize: "14px", color: "#50617d" }}>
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
                color: "#50617d",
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
                <div style={{ display: "flex", fontSize: "12px", color: "#50617d" }}>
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
                  color: "#101e3a",
                }}
              >
                {firstMinValue}
              </div>
              {firstMinCount ? (
                <div
                  style={{
                    display: "flex",
                    fontSize: "15px",
                    color: "#334664",
                  }}
                >
                  {firstMinCount}
                </div>
              ) : null}
            </div>
            <div style={{ display: "flex", fontSize: "14px", color: "#50617d" }}>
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
            borderTop: "1px solid #cbd5e7",
            paddingTop: "14px",
            fontSize: "15px",
          }}
        >
          <div style={{ display: "flex", color: "#50617d" }}>
            Buying before an announcement is not proof of prior knowledge.
          </div>
          <div style={{ display: "flex", color: "#334664" }}>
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
