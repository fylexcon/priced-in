"use client";

import { useEffect } from "react";

/** The closed <details> that hides the element a fragment points to, if any. */
function closedDetailsFor(hash: string) {
  const id = decodeURIComponent(hash.replace(/^#/, ""));
  const target = id ? document.getElementById(id) : null;
  const details = target?.closest("details");
  return target && details && !details.open ? { target, details } : null;
}

// Chromium opens a closed <details> when the URL fragment targets something inside it,
// even without JavaScript. This does the same in browsers that don't.
export function OpenDetailsOnHash() {
  useEffect(() => {
    const revealCurrentHash = () => {
      const hit = closedDetailsFor(window.location.hash);
      if (!hit) return;
      hit.details.open = true;
      hit.target.scrollIntoView();
    };
    // Open before the browser follows the link, so its own scroll lands on visible content.
    // This also covers a second click on the same fragment, which fires no hashchange.
    const openBeforeJump = (event: MouseEvent) => {
      const link = (event.target as Element | null)?.closest?.('a[href^="#"]');
      const hit = link ? closedDetailsFor(link.getAttribute("href") ?? "") : null;
      if (hit) hit.details.open = true;
    };

    revealCurrentHash();
    window.addEventListener("hashchange", revealCurrentHash);
    document.addEventListener("click", openBeforeJump);
    return () => {
      window.removeEventListener("hashchange", revealCurrentHash);
      document.removeEventListener("click", openBeforeJump);
    };
  }, []);

  return null;
}
