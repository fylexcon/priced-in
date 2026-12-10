import { ImageResponse } from "next/og";
import { getAllEvents, getExclusions, getStats } from "@/lib/events";
import {
  formatSignedPercent,
  formatUsd,
  returnTone,
} from "@/lib/format";

export const size = {
  width: 1200,
  height: 630,
};

export const contentType = "image/png";
export const alt =
  "Priced In — Upbit Solana listing moves before vs after archive detection";

function toneColor(value: number | null | undefined): string {
  const tone = returnTone(value);
  if (tone === "pos") return "#2dd48f";
  if (tone === "neg") return "#f87171";
  return "#cbd5e1";
}

export default function HomeOpengraphImage() {
  const events = getAllEvents();
  const stats = getStats(events);
  const exclusions = getExclusions();

  const totalRpcOk = events.reduce(
    (sum, e) =>
      sum + (e.rpc_checks ?? []).filter((c) => c.ok && c.block_time_matches).length,
    0
  );
  const totalRpc = events.reduce(
    (sum, e) => sum + (e.rpc_checks ?? []).length,
    0
  );

  // Pick 4 contrasting real events to show range (post-notice spikes + pre-notice movers)
  const featuredSlugs = [
    "sanc-upbit-2026-11-13",
    "blend-upbit-2026-04-29",
    "useless-upbit-2026-09-08",
    "prl-upbit-2026-04-27",
  ];
  const featured = featuredSlugs
    .map((slug) => events.find((e) => e.slug === slug))
    .filter((e): e is NonNullable<typeof e> => Boolean(e));

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "#0b0e14",
          color: "#eef2f8",
          padding: "40px 48px 34px",
          fontFamily: "sans-serif",
        }}
      >
        {/* Top brand bar */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <div
              style={{
                display: "flex",
                fontSize: 16,
                fontWeight: 700,
                letterSpacing: "0.09em",
                textTransform: "uppercase",
                color: "#eef2f8",
                background: "#171e2c",
                border: "1px solid #2e394f",
                borderRadius: 999,
                padding: "6px 16px",
              }}
            >
              PRICED IN
            </div>
            <div style={{ display: "flex", fontSize: 17, color: "#8d9ab0" }}>
              Upbit × Solana DEX Event Study
            </div>
          </div>

          <div
            style={{
              display: "flex",
              fontSize: 15,
              color: "#2dd48f",
              fontWeight: 600,
            }}
          >
            {totalRpcOk}/{totalRpc} key txs verified on Solana RPC
          </div>
        </div>

        {/* Main headline */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 10,
            marginTop: 14,
          }}
        >
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              fontSize: 34,
              fontWeight: 700,
              lineHeight: 1.24,
              letterSpacing: "-0.02em",
              color: "#eef2f8",
            }}
          >
            Across {stats.comparableCount} paired events in our {stats.count}
            -token eligible archived sample, median 1h before detection was{" "}
            {formatSignedPercent(stats.medianPre1h)}; median 1h after was{" "}
            {formatSignedPercent(stats.medianPost1h)}.
          </div>
          <div style={{ display: "flex", fontSize: 18, color: "#8d9ab0" }}>
            Archived Upbit spot notices ({stats.count} kept,{" "}
            {exclusions.excluded.length} excluded with reasons) · 5-minute
            Solana DEX candles &amp; onchain swaps.
          </div>
        </div>

        {/* 4 aggregate stat tiles */}
        <div style={{ display: "flex", flexDirection: "row", gap: 16 }}>
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              flex: 1,
              background: "#121722",
              border: "1px solid #222a3a",
              borderRadius: 12,
              padding: "16px 20px",
            }}
          >
            <div
              style={{
                display: "flex",
                fontSize: 13,
                fontWeight: 600,
                textTransform: "uppercase",
                letterSpacing: "0.05em",
                color: "#8d9ab0",
              }}
            >
              Median 1h Before (n={stats.comparableCount})
            </div>
            <div
              style={{
                display: "flex",
                fontSize: 34,
                fontWeight: 800,
                color: toneColor(stats.medianPre1h),
                marginTop: 6,
              }}
            >
              {formatSignedPercent(stats.medianPre1h)}
            </div>
          </div>

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              flex: 1,
              background: "#121722",
              border: "1px solid #222a3a",
              borderRadius: 12,
              padding: "16px 20px",
            }}
          >
            <div
              style={{
                display: "flex",
                fontSize: 13,
                fontWeight: 600,
                textTransform: "uppercase",
                letterSpacing: "0.05em",
                color: "#8d9ab0",
              }}
            >
              Median 1h After (n={stats.comparableCount})
            </div>
            <div
              style={{
                display: "flex",
                fontSize: 34,
                fontWeight: 800,
                color: toneColor(stats.medianPost1h),
                marginTop: 6,
              }}
            >
              {formatSignedPercent(stats.medianPost1h)}
            </div>
            {stats.post1hCount !== stats.comparableCount && (
              <div
                style={{
                  display: "flex",
                  fontSize: 13,
                  color: "#8d9ab0",
                  marginTop: 4,
                }}
              >
                all {stats.post1hCount}:{" "}
                {formatSignedPercent(stats.medianPost1hAll)}
              </div>
            )}
          </div>

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              flex: 1,
              background: "#121722",
              border: "1px solid #222a3a",
              borderRadius: 12,
              padding: "16px 20px",
            }}
          >
            <div
              style={{
                display: "flex",
                fontSize: 13,
                fontWeight: 600,
                textTransform: "uppercase",
                letterSpacing: "0.05em",
                color: "#8d9ab0",
              }}
            >
              Moved More Before
            </div>
            <div
              style={{
                display: "flex",
                alignItems: "baseline",
                gap: 6,
                marginTop: 6,
              }}
            >
              <div
                style={{
                  display: "flex",
                  fontSize: 34,
                  fontWeight: 800,
                  color: "#eef2f8",
                }}
              >
                {stats.movedMoreBefore}
              </div>
              <div style={{ display: "flex", fontSize: 20, color: "#8d9ab0" }}>
                / {stats.comparableCount}
              </div>
            </div>
          </div>

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              flex: 1.2,
              background: "#121722",
              border: "1px solid #222a3a",
              borderRadius: 12,
              padding: "16px 20px",
            }}
          >
            <div
              style={{
                display: "flex",
                fontSize: 13,
                fontWeight: 600,
                textTransform: "uppercase",
                letterSpacing: "0.05em",
                color: "#8d9ab0",
              }}
            >
              Detection-Min Buys Total
            </div>
            <div
              style={{
                display: "flex",
                fontSize: 34,
                fontWeight: 800,
                color: "#eef2f8",
                marginTop: 6,
              }}
            >
              {formatUsd(stats.totalFirstMinuteUsd)}
            </div>
          </div>
        </div>

        {/* Highlight strip */}
        {featured.length > 0 && (
          <div style={{ display: "flex", flexDirection: "row", gap: 14 }}>
            {featured.map((ev) => (
              <div
                key={ev.slug}
                style={{
                  display: "flex",
                  flexDirection: "column",
                  flex: 1,
                  background: "#121722",
                  border: "1px solid #222a3a",
                  borderRadius: 10,
                  padding: "12px 16px",
                  gap: 6,
                }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      fontSize: 17,
                      fontWeight: 700,
                      color: "#eef2f8",
                    }}
                  >
                    {ev.symbol}
                  </div>
                  <div
                    style={{
                      display: "flex",
                      fontSize: 12,
                      color: "#8d9ab0",
                    }}
                  >
                    {ev.t.slice(0, 10)}
                  </div>
                </div>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    fontSize: 14,
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      color: toneColor(ev.returns.pre_1h),
                      fontWeight: 600,
                    }}
                  >
                    Pre {formatSignedPercent(ev.returns.pre_1h)}
                  </div>
                  <div
                    style={{
                      display: "flex",
                      color: toneColor(ev.returns.post_1h),
                      fontWeight: 600,
                    }}
                  >
                    Post {formatSignedPercent(ev.returns.post_1h)}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Footer */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            paddingTop: 14,
            borderTop: "1px solid #222a3a",
            fontSize: 15,
          }}
        >
          <div style={{ display: "flex", color: "#8d9ab0" }}>
            Buying before an announcement is not proof of prior knowledge.
          </div>
          <div style={{ display: "flex", fontWeight: 700, color: "#7ab3ff" }}>
            Data by CoinGecko API
          </div>
        </div>
      </div>
    ),
    size
  );
}
