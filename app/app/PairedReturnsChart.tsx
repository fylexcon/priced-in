"use client";

import { useMemo, useState, type CSSProperties } from "react";
import Link from "next/link";
import { formatSignedPercent, returnTone } from "@/lib/format";
import type { EventTableRow } from "../components/EventsTable";
import styles from "./PairedReturnsChart.module.css";

type PlotSortKey = "shift" | "pre" | "latest";

interface PairedItem {
  slug: string;
  symbol: string;
  name: string;
  t: string;
  pre: number;
  post: number;
  shift: number;
  movedMoreBefore: boolean;
}

const SORT_OPTIONS: { key: PlotSortKey; label: string }[] = [
  { key: "shift", label: "After − Before" },
  { key: "pre", label: "1h before" },
  { key: "latest", label: "Latest" },
];

function buildScale(values: number[]) {
  const rawLow = Math.min(0, ...values);
  const rawHigh = Math.max(0, ...values);
  const rawSpan = Math.max(1, rawHigh - rawLow);

  const step =
    rawSpan > 200
      ? 100
      : rawSpan > 80
        ? 50
        : rawSpan > 35
          ? 25
          : rawSpan > 15
            ? 10
            : 5;

  const pad = Math.max(4, rawSpan * 0.045);
  const domainMin = rawLow < 0 ? rawLow - pad : -Math.max(2, pad * 0.5);
  const domainMax = rawHigh > 0 ? rawHigh + pad : Math.max(2, pad * 0.5);
  const span = domainMax - domainMin || 1;
  const toPct = (value: number) => ((value - domainMin) / span) * 100;

  const ticks: number[] = [];
  for (let v = -step; v >= domainMin + pad * 0.15; v -= step) {
    ticks.unshift(v);
  }
  ticks.push(0);
  for (let v = step; v <= domainMax - pad * 0.1; v += step) {
    ticks.push(v);
  }

  return {
    toPct,
    ticks,
    zeroPct: toPct(0),
  };
}

function formatAxisTick(value: number): string {
  if (value === 0) return "0%";
  return `${value > 0 ? "+" : ""}${value}%`;
}

export function PairedReturnsChart({ rows }: { rows: EventTableRow[] }) {
  const [sortBy, setSortBy] = useState<PlotSortKey>("shift");
  const [externalHighlight, setExternalHighlight] = useState<string | null>(
    null
  );

  const { paired, unpaired } = useMemo(() => {
    const pairedItems: PairedItem[] = [];
    const unpairedItems: EventTableRow[] = [];

    for (const row of rows) {
      if (
        row.pre_1h === null ||
        row.post_1h === null ||
        !Number.isFinite(row.pre_1h) ||
        !Number.isFinite(row.post_1h)
      ) {
        unpairedItems.push(row);
        continue;
      }
      pairedItems.push({
        slug: row.slug,
        symbol: row.symbol,
        name: row.name,
        t: row.t,
        pre: row.pre_1h,
        post: row.post_1h,
        shift: row.post_1h - row.pre_1h,
        movedMoreBefore: Math.abs(row.pre_1h) > Math.abs(row.post_1h),
      });
    }

    return { paired: pairedItems, unpaired: unpairedItems };
  }, [rows]);

  const sortedPaired = useMemo(() => {
    const copy = [...paired];
    copy.sort((a, b) => {
      if (sortBy === "shift") {
        return b.shift - a.shift || b.post - a.post;
      }
      if (sortBy === "pre") {
        return b.pre - a.pre || b.post - a.post;
      }
      return Date.parse(b.t) - Date.parse(a.t);
    });
    return copy;
  }, [paired, sortBy]);

  const scale = useMemo(
    () => buildScale(paired.flatMap((item) => [item.pre, item.post])),
    [paired]
  );

  if (!paired.length) return null;

  const movedMoreBeforeItems = paired.filter((item) => item.movedMoreBefore);
  const largestAfter = paired.reduce((best, item) =>
    item.post > best.post ? item : best
  );
  const beforeContrastPool =
    movedMoreBeforeItems.length > 0 ? movedMoreBeforeItems : paired;
  const strongestBeforeContrast = beforeContrastPool.reduce((best, item) =>
    item.shift < best.shift ? item : best
  );
  const showContrastStrip =
    largestAfter.slug !== strongestBeforeContrast.slug;

  return (
    <section
      className={`section ${styles.section}`}
      id="paired-returns"
      aria-labelledby="paired-returns-title"
    >
      <div className="section-head">
        <h2 id="paired-returns-title">
          Paired one-hour returns ({paired.length})
        </h2>
        <div className={styles.sectionNav}>
          <a href="#events-table" className={styles.backToTable}>
            Back to table <span aria-hidden="true">↑</span>
          </a>
        </div>
      </div>

      <figure className={styles.card}>
        <figcaption className={styles.caption}>
          Every paired event plotted on one shared percentage scale around the
          dashed 0% baseline. Open rings mark the 1h move before archive
          detection; violet dots mark the 1h move after. Select any row to open
          its 5-minute chart and onchain buys.
        </figcaption>

        {showContrastStrip && (
          <div
            className={styles.contrastStrip}
            aria-label="Contrasting events"
          >
            <Link
              href={`/e/${largestAfter.slug}`}
              className={`${styles.contrastCard} ${styles.contrastAfter}`}
              onMouseEnter={() => setExternalHighlight(largestAfter.slug)}
              onMouseLeave={() => setExternalHighlight(null)}
              onFocus={() => setExternalHighlight(largestAfter.slug)}
              onBlur={() => setExternalHighlight(null)}
            >
              <span className={styles.contrastMeta}>
                <span className={styles.contrastLabel}>
                  Biggest move after detection
                </span>
                <span className={styles.contrastTitle}>
                  <strong className={styles.contrastSymbol}>
                    {largestAfter.symbol}
                  </strong>
                  <span className={styles.contrastName}>
                    {largestAfter.name}
                  </span>
                </span>
              </span>
              <span className={styles.contrastValues}>
                <span className={returnTone(largestAfter.pre)}>
                  {formatSignedPercent(largestAfter.pre)}
                </span>
                <span className={styles.contrastArrow} aria-hidden="true">
                  →
                </span>
                <span className={returnTone(largestAfter.post)}>
                  {formatSignedPercent(largestAfter.post)}
                </span>
              </span>
            </Link>

            <Link
              href={`/e/${strongestBeforeContrast.slug}`}
              className={`${styles.contrastCard} ${styles.contrastBefore}`}
              onMouseEnter={() =>
                setExternalHighlight(strongestBeforeContrast.slug)
              }
              onMouseLeave={() => setExternalHighlight(null)}
              onFocus={() => setExternalHighlight(strongestBeforeContrast.slug)}
              onBlur={() => setExternalHighlight(null)}
            >
              <span className={styles.contrastMeta}>
                <span className={styles.contrastLabel}>
                  {strongestBeforeContrast.post < 0
                    ? "Moved before, fell after"
                    : "Moved more before detection"}
                </span>
                <span className={styles.contrastTitle}>
                  <strong className={styles.contrastSymbol}>
                    {strongestBeforeContrast.symbol}
                  </strong>
                  <span className={styles.contrastName}>
                    {strongestBeforeContrast.name}
                  </span>
                </span>
              </span>
              <span className={styles.contrastValues}>
                <span className={returnTone(strongestBeforeContrast.pre)}>
                  {formatSignedPercent(strongestBeforeContrast.pre)}
                </span>
                <span className={styles.contrastArrow} aria-hidden="true">
                  →
                </span>
                <span className={returnTone(strongestBeforeContrast.post)}>
                  {formatSignedPercent(strongestBeforeContrast.post)}
                </span>
              </span>
            </Link>
          </div>
        )}

        <div className={styles.toolbar}>
          <div className={styles.legend} aria-label="Plot legend">
            <span className={styles.legendItem}>
              <span className={styles.swatchPre} aria-hidden="true" />
              1h before
            </span>
            <span className={styles.legendItem}>
              <span className={styles.swatchPost} aria-hidden="true" />
              1h after
            </span>
            {movedMoreBeforeItems.length > 0 && (
              <span className={styles.legendItem}>
                <span
                  className={styles.swatchBeforeDominant}
                  aria-hidden="true"
                />
                Moved more before ({movedMoreBeforeItems.length})
              </span>
            )}
            <span className={styles.legendItem}>
              <span className={styles.swatchZero} aria-hidden="true" />
              0% line
            </span>
          </div>

          <div
            className={styles.sortGroup}
            role="group"
            aria-label="Sort paired returns plot"
          >
            {SORT_OPTIONS.map((option) => (
              <button
                key={option.key}
                type="button"
                className={`${styles.sortBtn} ${
                  sortBy === option.key ? styles.sortBtnActive : ""
                }`}
                aria-pressed={sortBy === option.key}
                onClick={() => setSortBy(option.key)}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>

        <div className={styles.plotFrame}>
          <div className={styles.headerRow} aria-hidden="true">
            <span>Event</span>
            <span className={styles.headerNum}>1h before</span>
            <span className={styles.headerNum}>1h after</span>
            <div className={styles.axisTrack}>
              {scale.ticks.map((tick) => {
                const pct = scale.toPct(tick);
                const alignClass =
                  pct < 7
                    ? styles.axisTickStart
                    : pct > 93
                      ? styles.axisTickEnd
                      : "";
                return (
                  <span
                    key={tick}
                    className={`${styles.axisTick} ${alignClass} ${
                      tick === 0 ? styles.axisTickZero : ""
                    }`}
                    style={{ left: `${pct.toFixed(3)}%` }}
                  >
                    {formatAxisTick(tick)}
                  </span>
                );
              })}
            </div>
          </div>

          <ol
            className={`paired-plot ${styles.plot} ${
              externalHighlight ? styles.plotHasExternal : ""
            }`}
            aria-label={`Paired 1h before and 1h after returns for ${paired.length} events on a shared percentage scale`}
          >
            {sortedPaired.map((item, index) => {
              const prePct = scale.toPct(item.pre);
              const postPct = scale.toPct(item.post);
              const minPct = Math.min(prePct, postPct);
              const widthPct = Math.abs(postPct - prePct);
              const isReverse = item.post < item.pre;
              const isHighlighted = externalHighlight === item.slug;

              const rowAriaLabel = [
                `${item.symbol} (${item.name}):`,
                `${formatSignedPercent(item.pre)} one hour before,`,
                `${formatSignedPercent(item.post)} one hour after archive detection`,
                item.movedMoreBefore ? "(moved more before detection)." : ".",
                "Open event details.",
              ].join(" ");

              return (
                <li
                  key={item.slug}
                  className={styles.item}
                  style={{ "--i": index } as CSSProperties}
                >
                  <Link
                    href={`/e/${item.slug}`}
                    className={`${styles.rowLink} ${
                      item.movedMoreBefore ? styles.rowLinkBefore : ""
                    } ${isHighlighted ? styles.rowLinkActive : ""}`}
                    aria-label={rowAriaLabel}
                  >
                    <span className={styles.eventCell}>
                      <span className={styles.symbolLine}>
                        <span className={styles.symbol}>{item.symbol}</span>
                        {item.movedMoreBefore && (
                          <span className={styles.beforeTag}>more before</span>
                        )}
                        <span className={styles.symbolArrow} aria-hidden="true">
                          →
                        </span>
                      </span>
                      <span className={styles.name}>{item.name}</span>
                    </span>

                    <span
                      className={`${styles.numCell} ${returnTone(item.pre)}`}
                    >
                      {formatSignedPercent(item.pre)}
                    </span>

                    <span
                      className={`${styles.numCell} ${returnTone(item.post)}`}
                    >
                      {formatSignedPercent(item.post)}
                    </span>

                    <span className={styles.track} aria-hidden="true">
                      <span
                        className={styles.negZone}
                        style={{ width: `${scale.zeroPct.toFixed(3)}%` }}
                      />
                      {scale.ticks.map((tick) =>
                        tick === 0 ? null : (
                          <span
                            key={tick}
                            className={styles.gridLine}
                            style={{ left: `${scale.toPct(tick).toFixed(3)}%` }}
                          />
                        )
                      )}
                      <span
                        className={styles.zeroLine}
                        style={{ left: `${scale.zeroPct.toFixed(3)}%` }}
                      />
                      <span
                        className={`${styles.connector} ${
                          isReverse ? styles.connectorReverse : ""
                        } ${
                          item.movedMoreBefore
                            ? styles.connectorBeforeDominant
                            : ""
                        }`}
                        style={{
                          left: `${minPct.toFixed(3)}%`,
                          width: `max(2px, ${widthPct.toFixed(3)}%)`,
                        }}
                      />
                      <span
                        className={`${styles.dotPos} ${styles.dotPosPre}`}
                        style={{ left: `${prePct.toFixed(3)}%` }}
                      >
                        <span className={styles.preDot} />
                      </span>
                      <span
                        className={`${styles.dotPos} ${styles.dotPosPost}`}
                        style={{ left: `${postPct.toFixed(3)}%` }}
                      >
                        <span className={styles.postDot} />
                      </span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ol>
        </div>

        <div className={styles.footerNote}>
          <span>
            <strong>Moved more before</strong> (|1h before| &gt; |1h after|):{" "}
            {movedMoreBeforeItems.length} of {paired.length}
            {movedMoreBeforeItems.length > 0
              ? ` (${movedMoreBeforeItems.map((i) => i.symbol).join(", ")})`
              : ""}
            .
          </span>
          {unpaired.length > 0 && (
            <span>
              Not plotted (missing 1h window):{" "}
              {unpaired.map((item) => item.symbol).join(", ")}.
            </span>
          )}
        </div>
      </figure>
    </section>
  );
}
