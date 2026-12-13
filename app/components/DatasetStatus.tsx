import archiveSnapshot from "@/data/snapshot.json";
import { DAILY_REBUILD_UTC, describeDataset, type DatasetSnapshot, type DatasetStatus as Status } from "@/lib/live.mjs";
import { getExclusions, getNoticeCounts, PRIMARY_EXCHANGE } from "@/lib/events";

export function getDatasetStatus(): Status {
  return describeDataset(archiveSnapshot as DatasetSnapshot);
}

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export const scheduleTime = `${String(DAILY_REBUILD_UTC.hour).padStart(2, "0")}:${String(DAILY_REBUILD_UTC.minute).padStart(2, "0")} UTC`;

/** Describe the build that produced this snapshot, without claiming daily runs before one is recorded. */
export function BuildLine({ status }: { status: Status }) {
  return (
    <>
      Last rebuilt <time dateTime={status.builtAt ?? undefined}>{status.builtAtText}</time>
      {" · "}
      {status.daily
        ? <>scheduled rebuild · daily at {scheduleTime}</>
        : status.automated
          ? <>manual build (GitHub Actions)</>
          : <>manual build</>}
    </>
  );
}

/**
 * What changed since the first published dataset, read from data/snapshot.json.
 * The first dataset was Upbit only, so notices from an added exchange's archive are reported as that archive, not as new notices.
 */
export function NewSinceLine({ status }: { status: Status }) {
  if (!status.baselineDateText) return null;
  const counts = getNoticeCounts();
  const baselineNotices = (archiveSnapshot as DatasetSnapshot).baseline?.notice_count ?? 0;
  const primaryNew = Math.max(0, (counts[PRIMARY_EXCHANGE] ?? 0) - baselineNotices);
  const added = Object.entries(counts).filter(([name]) => name !== PRIMARY_EXCHANGE);
  const excluded = getExclusions().excluded;
  const addedLines = added.map(([name, n]) => {
    const key = name.toLowerCase();
    const events = status.newEvents.filter((slug) => slug.includes(`-${key}-`)).length;
    const dropped = excluded.filter((x) => (x as { exchange?: string }).exchange === name).length;
    return `${name} archive added (${plural(n, "notice")}): ${plural(events, "event")}, ${dropped} excluded`;
  });
  const primaryEvents = status.newEvents.filter((slug) => !added.some(([name]) => slug.includes(`-${name.toLowerCase()}-`))).length;
  const primaryLine = primaryNew === 0 && status.pending.length === 0
    ? `No new ${PRIMARY_EXCHANGE} spot listing notices since ${status.baselineDateText}`
    : `${plural(primaryNew, `new ${PRIMARY_EXCHANGE} notice`)} since ${status.baselineDateText}: ${[
        plural(primaryEvents, "added as an event", "added as events"),
        status.pending.length ? `${status.pending.length} pending` : null,
      ].filter(Boolean).join(", ")}`;
  return <>{[primaryLine, ...addedLines].join(". ")}.</>;
}

export function PendingList({ status }: { status: Status }) {
  if (!status.pending.length) return null;
  return (
    <ul className="pending-list">
      {status.pending.map((p) => (
        <li key={`${p.ticker}-${p.t}`}>
          {p.source ? <a href={p.source} target="_blank" rel="noopener noreferrer">{p.ticker}</a> : p.ticker}
          {": "}
          {p.status === "retry"
            ? <span>pending · {p.reason}</span>
            : <>pending · eligible for screening from <time dateTime={p.available_after ?? undefined}>{p.availableAfterText}</time></>}
        </li>
      ))}
    </ul>
  );
}

/** Compact freshness strip for the landing page. */
export function DatasetStatusStrip() {
  const status = getDatasetStatus();
  return (
    <div className="dataset-status" aria-label="Dataset freshness">
      <p><span className={status.daily ? "status-dot" : "status-dot idle"} aria-hidden="true" /><BuildLine status={status} /></p>
      <p><NewSinceLine status={status} /></p>
      <PendingList status={status} />
    </div>
  );
}
