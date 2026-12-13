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

// Charts whose draw-in waits until they are on screen.
// PairedReturnsChart manages its own reveal/draw-in so React owns its classes and mobile hash jumps never stall.
const CHART_SELECTOR = ".featured-event .price-trace, .chart-canvas";

const STAGGER_MS = 100;
const MAX_STAGGER_STEPS = 6;

function getHashTarget(): Element | null {
  const raw = window.location.hash.slice(1);
  if (!raw) return null;
  try {
    return document.getElementById(decodeURIComponent(raw));
  } catch {
    return document.getElementById(raw);
  }
}

function touchesHashTarget(el: Element, target: Element | null): boolean {
  return Boolean(target && (el === target || el.contains(target) || target.contains(el)));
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

    const revealNow = (el: HTMLElement, delay = 0) => {
      if (!el.classList.contains("reveal")) return;
      revealer.unobserve(el);
      el.style.setProperty("--reveal-delay", `${delay}ms`);
      el.classList.add("is-revealed");
      // Drop the helper classes once settled so hover transitions take over.
      later(() => settle(el), delay + 1000);
    };

    const revealer = new IntersectionObserver(
      (entries) => {
        const batch = entries
          .filter((entry) => entry.isIntersecting)
          .map((entry) => entry.target as HTMLElement)
          .sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
        batch.forEach((el, index) => {
          const delay = Math.min(index, MAX_STAGGER_STEPS) * STAGGER_MS;
          revealNow(el, delay);
        });
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.01 }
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
      { rootMargin: "0px", threshold: 0.01 }
    );

    const initialHashTarget = getHashTarget();
    const revealTargets = Array.from(document.querySelectorAll<HTMLElement>(REVEAL_SELECTOR));
    revealTargets.forEach((el) => {
      if (el.classList.contains("reveal") || !below(el) || touchesHashTarget(el, initialHashTarget)) return;
      el.classList.add("reveal");
      revealer.observe(el);
    });

    const chartTargets = Array.from(document.querySelectorAll<Element>(CHART_SELECTOR));
    chartTargets.forEach((el) => {
      if (el.classList.contains("chart-wait")) return;
      // A canvas chart has not painted yet, so it can always wipe in.
      // An SVG chart already on screen or targeted by the URL hash stays as it is rather than blinking out.
      const canvas = el.classList.contains("chart-canvas");
      if (!canvas && (!below(el) || touchesHashTarget(el, initialHashTarget))) return;
      el.classList.add("chart-wait");
      charts.observe(el);
    });

    const onHashChange = () => {
      const target = getHashTarget();
      if (!target) return;
      revealTargets.forEach((el) => {
        if (touchesHashTarget(el, target)) revealNow(el, 0);
      });
      chartTargets.forEach((el) => {
        if (touchesHashTarget(el, target) && el.classList.contains("chart-wait")) {
          charts.unobserve(el);
          el.classList.add("chart-play");
        }
      });
    };

    window.addEventListener("hashchange", onHashChange);

    return () => {
      window.removeEventListener("hashchange", onHashChange);
      revealer.disconnect();
      charts.disconnect();
      timers.forEach((id) => window.clearTimeout(id));
      revealTargets.forEach((el) => {
        if (el.classList.contains("reveal")) settle(el);
      });
      chartTargets.forEach((el) => {
        if (el.classList.contains("chart-wait") && !el.classList.contains("chart-play")) {
          el.classList.remove("chart-wait");
        }
      });
    };
  }, [pathname]);

  return null;
}
