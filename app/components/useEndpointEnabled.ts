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
    return { status: r.status, ok: r.ok && Boolean(d?.ok), error: typeof d?.error === "string" ? d.error : "" };
  } catch {
    return { status: 0, ok: false, error: "" };
  }
}
