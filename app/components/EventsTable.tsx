"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  formatChainName,
  formatSignedPercent,
  formatUsd,
  formatUtcTimestamp,
  returnTone,
} from "@/lib/format";
import styles from "./EventsTable.module.css";

export interface EventTableRow {
  slug: string;
  symbol: string;
  name: string;
  t: string;
  bridged: boolean;
  native_chain: string;
  pre_1h: number | null;
  post_1h: number | null;
  post_6h: number | null;
  pre_hour_buy_usd: number | null;
  first_minute_usd: number | null;
}

type SortKey =
  | "symbol"
  | "t"
  | "pre_1h"
  | "post_1h"
  | "post_6h"
  | "pre_hour_buy_usd"
  | "first_minute_usd";

type SortDir = "asc" | "desc";

function compareNullableNumbers(
  a: number | null,
  b: number | null,
  dir: SortDir
): number {
  if (a === null && b === null) return 0;
  if (a === null) return 1;
  if (b === null) return -1;
  return dir === "asc" ? a - b : b - a;
}

export function EventsTable({ rows }: { rows: EventTableRow[] }) {
  const [sortKey, setSortKey] = useState<SortKey>("t");
  const [sortDir, setSortDir] = useState<SortDir>("desc");

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((prev) => (prev === "desc" ? "asc" : "desc"));
    } else {
      setSortKey(key);
      setSortDir(key === "symbol" ? "asc" : "desc");
    }
  };

  const sortedRows = useMemo(() => {
    const copy = [...rows];
    copy.sort((a, b) => {
      switch (sortKey) {
        case "symbol":
          return sortDir === "asc"
            ? a.symbol.localeCompare(b.symbol)
            : b.symbol.localeCompare(a.symbol);
        case "t": {
          const diff = Date.parse(a.t) - Date.parse(b.t);
          return sortDir === "asc" ? diff : -diff;
        }
        case "pre_1h":
          return compareNullableNumbers(a.pre_1h, b.pre_1h, sortDir);
        case "post_1h":
          return compareNullableNumbers(a.post_1h, b.post_1h, sortDir);
        case "post_6h":
          return compareNullableNumbers(a.post_6h, b.post_6h, sortDir);
        case "pre_hour_buy_usd":
          return compareNullableNumbers(
            a.pre_hour_buy_usd,
            b.pre_hour_buy_usd,
            sortDir
          );
        case "first_minute_usd":
          return compareNullableNumbers(
            a.first_minute_usd,
            b.first_minute_usd,
            sortDir
          );
      }
    });
    return copy;
  }, [rows, sortKey, sortDir]);

  const indicator = (key: SortKey) => {
    if (sortKey !== key) return <span className="sort-arrow muted">↕</span>;
    return (
      <span className="sort-arrow active">
        {sortDir === "desc" ? "↓" : "↑"}
      </span>
    );
  };

  const ariaSort = (key: SortKey): "ascending" | "descending" | "none" => {
    if (sortKey !== key) return "none";
    return sortDir === "asc" ? "ascending" : "descending";
  };

  return (
    <div className="table-wrap event-table-wrap" role="region" aria-label="Sortable listing events" tabIndex={0}>
      <table className={`events-table ${styles.table}`}>
        <thead>
          <tr>
            <th aria-sort={ariaSort("symbol")}>
              <button
                type="button"
                className="th-btn"
                onClick={() => handleSort("symbol")}
              >
                Token {indicator("symbol")}
              </button>
            </th>
            <th className="num" aria-sort={ariaSort("pre_1h")}>
              <button
                type="button"
                className="th-btn th-btn-num"
                onClick={() => handleSort("pre_1h")}
              >
                1h Before {indicator("pre_1h")}
              </button>
            </th>
            <th className="num" aria-sort={ariaSort("post_1h")}>
              <button
                type="button"
                className="th-btn th-btn-num"
                onClick={() => handleSort("post_1h")}
              >
                1h After {indicator("post_1h")}
              </button>
            </th>
            <th aria-sort={ariaSort("t")}>
              <button
                type="button"
                className="th-btn"
                onClick={() => handleSort("t")}
              >
                Detected (UTC) {indicator("t")}
              </button>
            </th>
            <th className="num" aria-sort={ariaSort("post_6h")}>
              <button
                type="button"
                className="th-btn th-btn-num"
                onClick={() => handleSort("post_6h")}
              >
                6h After {indicator("post_6h")}
              </button>
            </th>
            <th className="num" aria-sort={ariaSort("pre_hour_buy_usd")}>
              <button
                type="button"
                className="th-btn th-btn-num"
                onClick={() => handleSort("pre_hour_buy_usd")}
              >
                Buys 1h Pre {indicator("pre_hour_buy_usd")}
              </button>
            </th>
            <th className="num" aria-sort={ariaSort("first_minute_usd")}>
              <button
                type="button"
                className="th-btn th-btn-num"
                onClick={() => handleSort("first_minute_usd")}
              >
                Detection-Min Buys {indicator("first_minute_usd")}
              </button>
            </th>
          </tr>
        </thead>
        <tbody>
          {sortedRows.length === 0 && (
            <tr><td colSpan={7} className="empty-row">No eligible listing events in this snapshot.</td></tr>
          )}
          {sortedRows.map((row) => (
            <tr key={row.slug}>
              <td>
                <Link href={`/e/${row.slug}`} className="token-link">
                  <span className="token-primary">
                    <strong className="token-symbol">{row.symbol}</strong>
                    <span className="token-name">{row.name}</span>
                  </span>
                  {row.bridged && (
                    <span className="bridged-tag">
                      bridged from {formatChainName(row.native_chain)}
                    </span>
                  )}
                </Link>
              </td>
              <td className={`num ${returnTone(row.pre_1h)}`}>
                {formatSignedPercent(row.pre_1h)}
              </td>
              <td className={`num ${returnTone(row.post_1h)}`}>
                {formatSignedPercent(row.post_1h)}
              </td>
              <td className="mono-cell">{formatUtcTimestamp(row.t)}</td>
              <td className={`num ${returnTone(row.post_6h)}`}>
                {formatSignedPercent(row.post_6h)}
              </td>
              <td className="num">{formatUsd(row.pre_hour_buy_usd)}</td>
              <td className="num">{formatUsd(row.first_minute_usd)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
