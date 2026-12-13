"use client";

import { useState } from "react";

type Close = { time: number; close: number; y: number };

// Snap to clock boundaries, including missing candles. Never bridge a gap.
export function TraceCursor({ closes, detection }: { closes: Close[]; detection: number }) {
  const [active, setActive] = useState(false);
  const [slot, setSlot] = useState(0);
  const boundary = Math.floor(detection / 300) * 300;
  const start = detection - 7200;
  const time = boundary + slot * 300;
  const candle = closes.find(c => c.time === time);
  const x = (time - start) / 14400 * 100;
  const label = new Date(time * 1000).toISOString().slice(11, 16) + " UTC · " +
    (candle ? "$" + candle.close.toPrecision(6) : "No close");
  const first = Math.ceil((start - boundary) / 300);
  const last = Math.floor((detection + 7200 - boundary) / 300);

  return (
    <>
      <input type="range" className="trace-cursor" aria-label="Inspect five-minute closes"
        min={first} max={last} value={slot} aria-valuetext={label}
        onChange={event => setSlot(event.currentTarget.valueAsNumber)}
        onFocus={() => setActive(true)} onBlur={() => setActive(false)}
        onKeyDown={event => setActive(event.key !== "Escape")}
        onPointerMove={event => {
          const rect = event.currentTarget.getBoundingClientRect();
          const offset = (event.clientX - rect.left) / rect.width * 14400;
          setSlot(Math.max(first, Math.min(last, Math.round((start + offset - boundary) / 300))));
          setActive(true);
        }}
        onPointerLeave={event => { if (event.pointerType === "mouse") setActive(false); }}
      />
      {active && (
        <div aria-hidden="true" className="trace-readout" style={{ left: x + "%" }}>
          {candle && <i style={{ top: candle.y / 240 * 100 + "%" }} />}
          <span style={{ translate: `-${x}% 0` }}>{label}</span>
        </div>
      )}
    </>
  );
}
