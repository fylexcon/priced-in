"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

// Sections and cards that fade up once when they first scroll into view.
const REVEAL_SELECTOR = [
  ".landing-section",
  ".method-steps > li",
  ".endpoint-list > div",
  ".faq details",
  ".contact-grid > div",
  ".dashboard > .section",
  ".event-page > .section",
  ".event-page > .callout-card",
  ".returns-grid > .stat-tile",
  ".links-grid > *",
  ".doc-page > .doc-section",
].join(",");

// Headline numbers that count up to their exact rendered value.
const COUNT_SELECTOR = [
  ".hero-metrics strong",
  ".archive-strip dd",
  ".featured-returns dd",
  ".stats-strip .stat-value",
  ".returns-grid .stat-value",
].join(",");

// Charts whose draw-in waits until they are on screen.
const CHART_SELECTOR = ".featured-event .price-trace, .paired-plot, .chart-canvas";

const COUNT_MS = 1200;
const STAGGER_MS = 100;
const MAX_STAGGER_STEPS = 6;

function firstNumericTextNode(el: Element): Text | null {
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (/\d/.test(node.nodeValue ?? "")) return node as Text;
  }
  return null;
}

function countUp(el: HTMLElement, delay: number) {
  const node = firstNumericTextNode(el);
  if (!node) return;
  const original = node.nodeValue ?? "";
  const match = original.match(/^([^\d]*)(\d[\d,]*(?:\.\d+)?)([\s\S]*)$/);
  if (!match) return;
  const [, prefix, numeric, suffix] = match;
  const decimals = (numeric.split(".")[1] ?? "").length;
  const grouped = numeric.includes(",");
  const target = Number(numeric.replace(/,/g, ""));
  if (!Number.isFinite(target) || target === 0) return;

  const format = (value: number) =>
    value.toLocaleString("en-US", {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
      useGrouping: grouped,
    });

  // Hold the box at its final size so neighbours never move while digits change.
  const rect = el.getBoundingClientRect();
  const previous = { width: el.style.width, height: el.style.height, whiteSpace: el.style.whiteSpace };
  el.style.width = `${rect.width}px`;
  el.style.height = `${rect.height}px`;
  el.style.whiteSpace = "nowrap";
  node.nodeValue = prefix + format(0) + suffix;

  let start = 0;
  const finish = () => {
    node.nodeValue = original;
    el.style.width = previous.width;
    el.style.height = previous.height;
    el.style.whiteSpace = previous.whiteSpace;
  };
  const step = (now: number) => {
    if (!start) start = now + delay;
    const progress = Math.min(1, Math.max(0, (now - start) / COUNT_MS));
    if (progress >= 1 || !node.isConnected) {
      finish();
      return;
    }
    const eased = 1 - Math.pow(1 - progress, 3);
    node.nodeValue = prefix + format(target * eased) + suffix;
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

export function MotionRoot() {
  const pathname = usePathname();

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (reduced.matches || !("IntersectionObserver" in window)) return;

    const fold = window.innerHeight * 0.92;
    const below = (el: Element) => el.getBoundingClientRect().top > fold;
    const timers = new Set<number>();
    const later = (fn: () => void, ms: number) => {
      const id = window.setTimeout(() => {
        timers.delete(id);
        fn();
      }, ms);
      timers.add(id);
    };

    const settle = (el: HTMLElement) => {
      el.classList.remove("reveal", "is-revealed");
      el.style.removeProperty("--reveal-delay");
    };

    const revealer = new IntersectionObserver(
      (entries) => {
        const batch = entries
          .filter((entry) => entry.isIntersecting)
          .map((entry) => entry.target as HTMLElement)
          .sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
        batch.forEach((el, index) => {
          revealer.unobserve(el);
          const delay = Math.min(index, MAX_STAGGER_STEPS) * STAGGER_MS;
          el.style.setProperty("--reveal-delay", `${delay}ms`);
          el.classList.add("is-revealed");
          // Drop the helper classes once settled so hover transitions take over.
          later(() => settle(el), delay + 1000);
        });
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.01 }
    );

    const counter = new IntersectionObserver(
      (entries) => {
        entries
          .filter((entry) => entry.isIntersecting)
          .forEach((entry, index) => {
            counter.unobserve(entry.target);
            countUp(entry.target as HTMLElement, 120 + index * 80);
          });
      },
      { rootMargin: "0px 0px -6% 0px" }
    );

    const charts = new IntersectionObserver(
      (entries) => {
        entries
          .filter((entry) => entry.isIntersecting)
          .forEach((entry) => {
            charts.unobserve(entry.target);
            entry.target.classList.add("chart-play");
          });
      },
      { rootMargin: "0px 0px -12% 0px", threshold: 0.15 }
    );

    const revealTargets = Array.from(document.querySelectorAll<HTMLElement>(REVEAL_SELECTOR));
    revealTargets.forEach((el) => {
      if (el.classList.contains("reveal") || !below(el)) return;
      el.classList.add("reveal");
      revealer.observe(el);
    });

    document.querySelectorAll<HTMLElement>(COUNT_SELECTOR).forEach((el) => counter.observe(el));

    document.querySelectorAll<Element>(CHART_SELECTOR).forEach((el) => {
      if (el.classList.contains("chart-wait")) return;
      // A canvas chart has not painted yet, so it can always wipe in.
      // An SVG chart already on screen stays as it is rather than blinking out.
      const canvas = el.classList.contains("chart-canvas");
      if (!canvas && !below(el)) return;
      el.classList.add("chart-wait");
      charts.observe(el);
    });

    return () => {
      revealer.disconnect();
      counter.disconnect();
      charts.disconnect();
      timers.forEach((id) => window.clearTimeout(id));
      revealTargets.forEach((el) => {
        if (el.classList.contains("reveal")) settle(el);
      });
    };
  }, [pathname]);

  return null;
}
