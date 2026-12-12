"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";

type Example = { symbol: string; slug: string; name: string; before: string; after: string; plot: ReactNode };

export function CasePicker({ cases }: { cases: Example[] }) {
  const [index, select] = useState(0);
  const current = cases[index] ?? cases[0];
  if (!current) return null;
  return (
    <figure className="hero-example">
      <figcaption>
        <div role="group" aria-label="Choose an example event" className="case-switch">
          {cases.map(({ symbol, slug }, i) => (
            <button key={slug} type="button" aria-pressed={current.slug === slug} onClick={() => select(i)}>{symbol}</button>
          ))}
        </div>
        <Link href={`/e/${current.slug}`}>Open {current.name} <span aria-hidden="true">↗</span></Link>
      </figcaption>
      <div key={current.slug} aria-live="polite">
        <div className="case-pair"><span>{current.before} 1h before</span><span>{current.after} 1h after</span></div>
        {current.plot}
        <div className="case-scale"><span>−2h</span><span>Notice detected</span><span>+2h</span></div>
      </div>
      <small className="case-note">Five-minute closes · Breaks mark missing candles</small>
    </figure>
  );
}
