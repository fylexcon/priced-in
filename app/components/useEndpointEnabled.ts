"use client";

import { useEffect, useState } from "react";

/** null while checking, then whether the server has the env vars this form needs. */
export function useEndpointEnabled(path: string) {
  const [enabled, setEnabled] = useState<boolean | null>(null);
  useEffect(() => {
    let live = true;
    fetch(path, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : { enabled: false }))
      .then((d) => live && setEnabled(Boolean(d?.enabled)))
      .catch(() => live && setEnabled(false));
    return () => {
      live = false;
    };
  }, [path]);
  return [enabled, setEnabled] as const;
}

export async function postJson(path: string, payload: unknown) {
  try {
    const r = await fetch(path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(payload) });
    const d = await r.json().catch(() => ({}));
    const retryHeader = r.headers.get("retry-after");
    const numeric = retryHeader && /^\d+$/.test(retryHeader) ? Number(retryHeader) : NaN;
    const seconds = Number.isFinite(numeric) ? numeric : (Date.parse(retryHeader || "") - Date.now()) / 1000;
    return {
      unavailable: r.status === 503 && d?.enabled === false,
      ok: r.ok && Boolean(d?.ok),
      error: typeof d?.error === "string" ? d.error : "",
      retryAfter: r.status === 429 ? Math.max(1, Math.ceil(Number.isFinite(seconds) ? seconds : 60)) : 0,
    };
  } catch {
    return { unavailable: false, ok: false, error: "", retryAfter: 0 };
  }
}

export function useRetryAfter() {
  const [retryAfter, setRetryAfter] = useState(0);
  useEffect(() => {
    if (!retryAfter) return;
    const timer = window.setTimeout(() => setRetryAfter(0), Math.min(retryAfter, 86400) * 1000);
    return () => window.clearTimeout(timer);
  }, [retryAfter]);

  const minutes = Math.ceil(retryAfter / 60);
  const unit = retryAfter >= 60 ? "minute" : "second";
  const count = retryAfter >= 60 ? minutes : retryAfter;
  const retryMessage = retryAfter ? `Too many submissions. Try again in ${count} ${unit}${count === 1 ? "" : "s"}.` : "";
  return { retryAfter, setRetryAfter, retryMessage };
}
