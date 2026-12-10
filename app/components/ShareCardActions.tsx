"use client";

import { useEffect, useState } from "react";
import {
  buildEventUrl,
  buildXIntentUrl,
  getEventCardPath,
} from "@/lib/share.mjs";

interface ShareCardActionsProps {
  slug: string;
  symbol: string;
  shareText: string;
  fallbackOrigin: string;
}

export function ShareCardActions({
  slug,
  symbol,
  shareText,
  fallbackOrigin,
}: ShareCardActionsProps) {
  const [origin, setOrigin] = useState(fallbackOrigin);
  const [copyStatus, setCopyStatus] = useState<"idle" | "copied" | "error">(
    "idle"
  );

  useEffect(() => {
    if (typeof window !== "undefined" && window.location?.origin) {
      // Share the canonical domain; only fall back to the current origin for local/dev servers.
      if (/localhost|127\.0\.0\.1/.test(fallbackOrigin)) setOrigin(window.location.origin);
    }
  }, [fallbackOrigin]);

  const eventUrl = buildEventUrl(slug, origin);
  const xIntentUrl = buildXIntentUrl(shareText, eventUrl);
  const cardPath = getEventCardPath(slug);

  async function handleCopyLink() {
    const urlToCopy = buildEventUrl(slug, origin);

    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(urlToCopy);
      } else {
        const input = document.createElement("textarea");
        input.value = urlToCopy;
        input.setAttribute("readonly", "");
        input.style.position = "fixed";
        input.style.opacity = "0";
        document.body.appendChild(input);
        input.select();
        const ok = document.execCommand("copy");
        document.body.removeChild(input);
        if (!ok) {
          throw new Error("Copy command rejected");
        }
      }
      setCopyStatus("copied");
      window.setTimeout(() => setCopyStatus("idle"), 2000);
    } catch {
      setCopyStatus("error");
      window.setTimeout(() => setCopyStatus("idle"), 2500);
    }
  }

  return (
    <div className="share-actions" role="group" aria-label={`Share ${symbol} card`}>
      <a
        href={xIntentUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="share-btn share-btn-primary"
      >
        Share on X ↗
      </a>
      <button
        type="button"
        onClick={handleCopyLink}
        className="share-btn"
        aria-live="polite"
      >
        {copyStatus === "copied"
          ? "Link copied"
          : copyStatus === "error"
            ? "Copy failed"
            : "Copy link"}
      </button>
      <a
        href={cardPath}
        target="_blank"
        rel="noopener noreferrer"
        className="share-btn"
      >
        Open share card ↗
      </a>
      <a
        href={cardPath}
        download={`${slug}-priced-in.png`}
        className="share-btn"
      >
        Download PNG
      </a>
    </div>
  );
}
