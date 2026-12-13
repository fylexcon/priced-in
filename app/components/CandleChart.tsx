"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  CandlestickSeries,
  ColorType,
  CrosshairMode,
  createChart,
  type CandlestickData,
  type IChartApi,
  type IPrimitivePaneRenderer,
  type IPrimitivePaneView,
  type ISeriesApi,
  type ISeriesPrimitive,
  type PrimitivePaneViewZOrder,
  type SeriesAttachedParameter,
  type Time,
  type UTCTimestamp,
} from "lightweight-charts";
import type { CanvasRenderingTarget2D } from "fancy-canvas";
import type { EventCandle } from "@/lib/events";

interface CandleChartProps {
  candles: EventCandle[];
  noticeTimeIso: string;
  priceBefore: number | null;
  symbol: string;
}

function getPriceFormat(price: number | null): {
  type: "price";
  precision: number;
  minMove: number;
} {
  const p = price && price > 0 ? price : 0.01;
  if (p >= 10) return { type: "price", precision: 2, minMove: 0.01 };
  if (p >= 1) return { type: "price", precision: 4, minMove: 0.0001 };
  if (p >= 0.01) return { type: "price", precision: 5, minMove: 0.00001 };
  if (p >= 0.0001) return { type: "price", precision: 6, minMove: 0.000001 };
  return { type: "price", precision: 8, minMove: 0.00000001 };
}

function interpolateTimeToX(
  chart: IChartApi,
  candleTimes: number[],
  targetSec: number
): number | null {
  if (candleTimes.length === 0) return null;
  const timeScale = chart.timeScale();

  if (targetSec <= candleTimes[0]) {
    return timeScale.timeToCoordinate(candleTimes[0] as UTCTimestamp);
  }
  const lastIdx = candleTimes.length - 1;
  if (targetSec >= candleTimes[lastIdx]) {
    return timeScale.timeToCoordinate(candleTimes[lastIdx] as UTCTimestamp);
  }

  let lo = 0;
  let hi = lastIdx;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    if (candleTimes[mid] <= targetSec) {
      lo = mid;
    } else {
      hi = mid;
    }
  }

  const t0 = candleTimes[lo];
  const t1 = candleTimes[hi];
  const x0 = timeScale.timeToCoordinate(t0 as UTCTimestamp);
  const x1 = timeScale.timeToCoordinate(t1 as UTCTimestamp);

  if (x0 === null && x1 === null) return null;
  if (x0 === null) return x1;
  if (x1 === null || t1 === t0) return x0;

  const ratio = (targetSec - t0) / (t1 - t0);
  return x0 + ratio * (x1 - x0);
}

class ShadingRenderer implements IPrimitivePaneRenderer {
  private readonly xPre: number | null;
  private readonly xNotice: number | null;
  private readonly xPost: number | null;

  constructor(
    xPre: number | null,
    xNotice: number | null,
    xPost: number | null
  ) {
    this.xPre = xPre;
    this.xNotice = xNotice;
    this.xPost = xPost;
  }

  draw(target: CanvasRenderingTarget2D): void {
    target.useMediaCoordinateSpace(({ context, mediaSize }) => {
      const { width, height } = mediaSize;

      // [T-1h, T) pre-notice hour shading
      if (this.xPre !== null && this.xNotice !== null) {
        const left = Math.max(0, Math.min(width, this.xPre));
        const right = Math.max(0, Math.min(width, this.xNotice));
        if (right > left) {
          context.fillStyle = "rgba(216, 64, 32, 0.10)";
          context.fillRect(left, 0, right - left, height);
        }
      }

      // [T, T+1h) post-notice hour shading
      if (this.xNotice !== null && this.xPost !== null) {
        const left = Math.max(0, Math.min(width, this.xNotice));
        const right = Math.max(0, Math.min(width, this.xPost));
        if (right > left) {
          context.fillStyle = "rgba(32, 74, 234, 0.10)";
          context.fillRect(left, 0, right - left, height);
        }
      }
    });
  }
}

class NoticeLineRenderer implements IPrimitivePaneRenderer {
  private readonly xNotice: number | null;

  constructor(xNotice: number | null) {
    this.xNotice = xNotice;
  }

  draw(target: CanvasRenderingTarget2D): void {
    if (this.xNotice === null) return;
    const xPos = this.xNotice;

    target.useMediaCoordinateSpace(({ context, mediaSize }) => {
      const { width, height } = mediaSize;
      if (xPos < -2 || xPos > width + 2) return;

      context.save();

      // Vertical dashed line at T
      context.strokeStyle = "#c43214";
      context.lineWidth = 1.5;
      context.setLineDash([4, 4]);
      context.beginPath();
      context.moveTo(Math.round(xPos) + 0.5, 0);
      context.lineTo(Math.round(xPos) + 0.5, height);
      context.stroke();
      context.setLineDash([]);

      // Label pill "Archive detection"
      const label = "Archive detection";
      context.font =
        '600 11px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
      const textWidth = context.measureText(label).width;
      const padX = 7;
      const pillW = textWidth + padX * 2;
      const pillH = 20;
      const pillY = 8;

      let pillX = xPos - pillW / 2;
      if (pillX < 6) pillX = 6;
      if (pillX + pillW > width - 6) pillX = width - 6 - pillW;

      const radius = 4;
      context.fillStyle = "#c43214";
      context.beginPath();
      context.moveTo(pillX + radius, pillY);
      context.lineTo(pillX + pillW - radius, pillY);
      context.quadraticCurveTo(
        pillX + pillW,
        pillY,
        pillX + pillW,
        pillY + radius
      );
      context.lineTo(pillX + pillW, pillY + pillH - radius);
      context.quadraticCurveTo(
        pillX + pillW,
        pillY + pillH,
        pillX + pillW - radius,
        pillY + pillH
      );
      context.lineTo(pillX + radius, pillY + pillH);
      context.quadraticCurveTo(
        pillX,
        pillY + pillH,
        pillX,
        pillY + pillH - radius
      );
      context.lineTo(pillX, pillY + radius);
      context.quadraticCurveTo(pillX, pillY, pillX + radius, pillY);
      context.closePath();
      context.fill();

      context.fillStyle = "#ffffff";
      context.textBaseline = "middle";
      context.textAlign = "center";
      context.fillText(label, pillX + pillW / 2, pillY + pillH / 2 + 0.5);

      context.restore();
    });
  }
}

class ShadingPaneView implements IPrimitivePaneView {
  private xPre: number | null = null;
  private xNotice: number | null = null;
  private xPost: number | null = null;

  update(xPre: number | null, xNotice: number | null, xPost: number | null) {
    this.xPre = xPre;
    this.xNotice = xNotice;
    this.xPost = xPost;
  }

  zOrder(): PrimitivePaneViewZOrder {
    return "bottom";
  }

  renderer(): IPrimitivePaneRenderer | null {
    return new ShadingRenderer(this.xPre, this.xNotice, this.xPost);
  }
}

class NoticeLinePaneView implements IPrimitivePaneView {
  private xNotice: number | null = null;

  update(xNotice: number | null) {
    this.xNotice = xNotice;
  }

  zOrder(): PrimitivePaneViewZOrder {
    return "top";
  }

  renderer(): IPrimitivePaneRenderer | null {
    return new NoticeLineRenderer(this.xNotice);
  }
}

class NoticeOverlayPrimitive implements ISeriesPrimitive<Time> {
  private readonly noticeSec: number;
  private readonly candleTimes: number[];
  private chart: IChartApi | null = null;
  private readonly shadingView = new ShadingPaneView();
  private readonly lineView = new NoticeLinePaneView();
  private readonly views: readonly IPrimitivePaneView[];

  constructor(noticeSec: number, candleTimes: number[]) {
    this.noticeSec = noticeSec;
    this.candleTimes = candleTimes;
    this.views = [this.shadingView, this.lineView];
  }

  attached(param: SeriesAttachedParameter<Time>): void {
    this.chart = param.chart;
    this.updateAllViews();
  }

  detached(): void {
    this.chart = null;
  }

  updateAllViews(): void {
    if (!this.chart) return;
    const xPre = interpolateTimeToX(
      this.chart,
      this.candleTimes,
      this.noticeSec - 3600
    );
    const xNotice = interpolateTimeToX(
      this.chart,
      this.candleTimes,
      this.noticeSec
    );
    const xPost = interpolateTimeToX(
      this.chart,
      this.candleTimes,
      this.noticeSec + 3600
    );
    this.shadingView.update(xPre, xNotice, xPost);
    this.lineView.update(xNotice);
  }

  paneViews(): readonly IPrimitivePaneView[] {
    return this.views;
  }
}

// Keep a static plot until the interactive canvas mounts.
function StaticCandles({ data, notice, symbol }: {
  data: CandlestickData<UTCTimestamp>[];
  notice: number;
  symbol: string;
}) {
  const min = Math.min(...data.map(d => d.low));
  const max = Math.max(...data.map(d => d.high));
  const y = (value: number) => Math.round(290 - 280 * (value - min) / (max - min || 1));
  const x = (time: number) => 5 + 990 * (time - data[0].time) / (data[data.length - 1].time - data[0].time || 1);
  const width = Math.max(1, Math.min(8, x(data[0].time + 300) - 6));
  return (
    <svg className="static-candles" viewBox="0 0 1000 300" preserveAspectRatio="none" role="img"
      aria-label={`${symbol} five-minute candles in USD, low ${min}, high ${max}. Dashed line marks archive detection.`}>
      {data.map(d => (
        <g key={d.time} stroke={d.close >= d.open ? "var(--pos)" : "var(--neg)"}>
          <path d={`M${x(d.time)} ${y(d.high)} V${y(d.low)}`} />
          <path strokeWidth={width} d={`M${x(d.time)} ${y(d.open)} V${y(d.close)}`} />
        </g>
      ))}
      <path stroke="var(--accent)" strokeWidth="2" strokeDasharray="5" d={`M${x(notice)} 0 V300`} />
    </svg>
  );
}

export function CandleChart({
  candles,
  noticeTimeIso,
  priceBefore,
  symbol,
}: CandleChartProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const [rangeMode, setRangeMode] = useState<"full" | "focus">("full");

  const noticeSec = useMemo(
    () => Math.floor(Date.parse(noticeTimeIso) / 1000),
    [noticeTimeIso]
  );

  const seriesData = useMemo<CandlestickData<UTCTimestamp>[]>(() => {
    const sorted = [...candles].sort((a, b) => a[0] - b[0]);
    const deduped: CandlestickData<UTCTimestamp>[] = [];
    let lastTs = -1;
    for (const [ts, o, h, l, c] of sorted) {
      if (ts === lastTs) continue;
      lastTs = ts;
      deduped.push({
        time: ts as UTCTimestamp,
        open: o,
        high: h,
        low: l,
        close: c,
      });
    }
    return deduped;
  }, [candles]);

  const candleTimes = useMemo(
    () => seriesData.map((d) => Number(d.time)),
    [seriesData]
  );

  useEffect(() => {
    const container = containerRef.current;
    if (!container || seriesData.length === 0) return;

    const representativePrice =
      priceBefore ?? seriesData[Math.floor(seriesData.length / 2)]?.close ?? null;

    const chart = createChart(container, {
      width: container.clientWidth,
      height: container.clientHeight,
      layout: {
        background: { type: ColorType.Solid, color: "#ffffff" },
        textColor: "#50617d",
        fontFamily:
          '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
        fontSize: 11,
      },
      grid: {
        vertLines: { color: "#e2e8f4" },
        horzLines: { color: "#e2e8f4" },
      },
      crosshair: {
        mode: CrosshairMode.Normal,
        vertLine: {
          color: "rgba(148, 163, 184, 0.45)",
          labelBackgroundColor: "#163874",
        },
        horzLine: {
          color: "rgba(148, 163, 184, 0.45)",
          labelBackgroundColor: "#163874",
        },
      },
      rightPriceScale: {
        borderColor: "#cbd5e7",
      },
      timeScale: {
        borderColor: "#cbd5e7",
        timeVisible: true,
        secondsVisible: false,
      },
    });

    chartRef.current = chart;

    const series: ISeriesApi<"Candlestick"> = chart.addSeries(
      CandlestickSeries,
      {
        upColor: "#204aea",
        downColor: "#b22c1a",
        borderUpColor: "#204aea",
        borderDownColor: "#b22c1a",
        wickUpColor: "#204aea",
        wickDownColor: "#b22c1a",
        priceFormat: getPriceFormat(representativePrice),
      }
    );

    series.setData(seriesData);

    const overlay = new NoticeOverlayPrimitive(noticeSec, candleTimes);
    series.attachPrimitive(overlay);

    chart.timeScale().fitContent();

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const { width, height } = entry.contentRect;
        if (width > 0 && height > 0) {
          chart.resize(Math.floor(width), Math.floor(height));
        }
      }
    });
    resizeObserver.observe(container);

    return () => {
      resizeObserver.disconnect();
      chart.remove();
      chartRef.current = null;
    };
  }, [seriesData, candleTimes, noticeSec, priceBefore]);

  useEffect(() => {
    const chart = chartRef.current;
    if (!chart || candleTimes.length === 0) return;

    if (rangeMode === "full") {
      chart.timeScale().fitContent();
    } else {
      const fromTarget = noticeSec - 3 * 3600;
      const toTarget = noticeSec + 3 * 3600;
      const from = Math.max(candleTimes[0], fromTarget) as UTCTimestamp;
      const to = Math.min(
        candleTimes[candleTimes.length - 1],
        toTarget
      ) as UTCTimestamp;
      if (to > from) {
        chart.timeScale().setVisibleRange({ from, to });
      } else {
        chart.timeScale().fitContent();
      }
    }
  }, [rangeMode, candleTimes, noticeSec]);

  if (seriesData.length === 0) {
    return (
      <div className="chart-card">
        <div className="chart-empty">
          No 5-minute candle data available for {symbol}.
        </div>
      </div>
    );
  }

  return (
    <section className="chart-card" aria-label={`${symbol} 5-minute price chart`}>
      <div className="chart-toolbar">
        <div className="chart-legend">
          <span className="legend-item">
            <span className="legend-swatch legend-pre" />
            <span>[T-1h, T) Pre-detection</span>
          </span>
          <span className="legend-item">
            <span className="legend-line" />
            <span>Archive detection (T)</span>
          </span>
          <span className="legend-item">
            <span className="legend-swatch legend-post" />
            <span>[T, T+1h) Post-detection</span>
          </span>
        </div>
        <div className="chart-controls" role="group" aria-label="Chart range">
          <button
            type="button"
            className={rangeMode === "full" ? "chart-btn active" : "chart-btn"}
            aria-pressed={rangeMode === "full"}
            onClick={() => setRangeMode("full")}
          >
            Full window
          </button>
          <button
            type="button"
            className={rangeMode === "focus" ? "chart-btn active" : "chart-btn"}
            aria-pressed={rangeMode === "focus"}
            onClick={() => setRangeMode("focus")}
          >
            Focus &plusmn;3h
          </button>
        </div>
      </div>
      <div className="chart-canvas">
        <div ref={containerRef} className="interactive-candles" />
        <StaticCandles data={seriesData} notice={noticeSec} symbol={symbol} />
      </div>
      <div className="chart-caption">
        Completed 5-minute candles (USD), placed at their UTC opening times.
        T is CryptoListing.ws archive detection time; the candle containing T
        can include trades on both sides.
      </div>
      <details className="candle-table">
        <summary>Candle data table ({seriesData.length} five-minute candles)</summary>
        <div className="candle-table-scroll">
          <table>
            <caption className="sr-only">{symbol} five-minute candles in USD by UTC opening time</caption>
            <thead>
              <tr><th scope="col">UTC open</th><th scope="col">Open</th><th scope="col">High</th><th scope="col">Low</th><th scope="col">Close</th></tr>
            </thead>
            <tbody>
              {seriesData.map((d) => (
                <tr key={Number(d.time)}>
                  <th scope="row">{new Date(Number(d.time) * 1000).toISOString().slice(5, 16).replace("T", " ")}{Number(d.time) <= noticeSec && noticeSec < Number(d.time) + 300 ? " (T)" : ""}</th>
                  <td>{d.open.toPrecision(6)}</td><td>{d.high.toPrecision(6)}</td><td>{d.low.toPrecision(6)}</td><td>{d.close.toPrecision(6)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </section>
  );
}
