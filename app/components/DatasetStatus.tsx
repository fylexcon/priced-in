import archiveSnapshot from "@/data/snapshot.json";
import { DAILY_REBUILD_UTC, describeDataset, type DatasetSnapshot, type DatasetStatus as Status } from "@/lib/live.mjs";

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

/** What changed since the first published dataset, read from data/snapshot.json. */
export function NewSinceLine({ status }: { status: Status }) {
  if (!status.baselineDateText) return null;
  if (status.newNotices === 0 && status.pending.length === 0) {
    return <>No new Upbit spot listing notices in the archive since {status.baselineDateText}.</>;
  }
  const parts = [
    `${plural(status.newEvents.length, "added as an event", "added as events")}`,
    status.pending.length ? `${status.pending.length} pending` : null,
    status.newExcluded ? `${status.newExcluded} excluded` : null,
  ].filter(Boolean);
  return <>{plural(status.newNotices, "new notice")} since {status.baselineDateText}: {parts.join(", ")}.</>;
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
