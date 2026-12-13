"use client";

import { useState, type KeyboardEvent, type ReactNode } from "react";
import Link from "next/link";

type Example = { symbol: string; slug: string; name: string; before: string; after: string; plot: ReactNode };

export function CasePicker({ cases }: { cases: Example[] }) {
  const [index, select] = useState(0);
  const current = cases[index] ?? cases[0];
  if (!current) return null;

  function chooseWithKeys(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const count = cases.length;
    let next: number;
    switch (event.key) {
      case "ArrowLeft": next = (index + count - 1) % count; break;
      case "ArrowRight": next = (index + 1) % count; break;
      case "Home": next = 0; break;
      case "End": next = count - 1; break;
      default: return;
    }
    event.preventDefault();
    select(next);
    event.currentTarget.parentElement?.querySelectorAll("button")[next]?.focus();
  }

  return (
    <figure className="hero-example">
      <figcaption>
        <div role="group" aria-label="Choose an example event" className="case-switch">
          {cases.map(({ symbol, slug }, i) => (
            <button key={slug} type="button" aria-pressed={current.slug === slug} onKeyDown={(event) => chooseWithKeys(event, i)} onClick={() => select(i)}>{symbol}</button>
          ))}
        </div>
        <Link href={`/e/${current.slug}`}>Open {current.name} <span aria-hidden="true">↗</span></Link>
      </figcaption>
      <div role="status" className="sr-only" aria-atomic="true">
        {current.name}. Returns at one-hour cutoffs, {current.before} before detection and {current.after} after.
      </div>
      <div key={current.slug}>
        <div className="case-pair"><span>{current.before} 1h before</span><span>{current.after} 1h after</span></div>
        {current.plot}
        <div className="case-scale"><span>−2h</span><span>Notice detected</span><span>+2h</span></div>
      </div>
      <small className="case-note">5m closes · Gaps mean no candle was recorded</small>
    </figure>
  );
}
