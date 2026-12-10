// Same-origin link crawler used by tests/links.test.mjs (and handy against the live site).
// Follows every internal <a href>, <img src>, <link href> and og:image it finds, starting from `starts`.

/** Pull candidate URLs out of an HTML document. Pure; unit tested. */
export function extractLinks(html) {
  const out = new Set();
  const re = /<(?:a|link|img|script)\b[^>]*?\s(?:href|src)=["']([^"'#][^"']*|#[^"']*)["']/gi;
  for (const m of html.matchAll(re)) out.add(m[1].replace(/&amp;/g, "&"));
  for (const m of html.matchAll(/<meta[^>]+(?:property|name)=["'](?:og:image|twitter:image)["'][^>]*content=["']([^"']+)["']/gi)) out.add(m[1].replace(/&amp;/g, "&"));
  return [...out];
}

/** Resolve `href` against `page`; return a same-origin path (with query) or null for external/mailto/fragment-only links. */
export function internalPath(href, page, origin) {
  if (/^(mailto:|tel:|javascript:|data:)/i.test(href) || href.startsWith("#")) return null;
  let u;
  try { u = new URL(href, page); } catch { return null; }
  const o = new URL(origin);
  // og:image URLs carry the production origin; treat any URL whose path we serve as internal only if same host
  if (u.host !== o.host) return null;
  return u.pathname + u.search;
}

/**
 * Crawl from `starts` (paths). Returns { pages: Map<path,status>, failures: [{path, status, from}] }.
 * `redirects` maps a path to the location it is allowed to redirect to.
 */
export async function crawl(origin, starts, { fetchImpl = fetch, redirects = {}, max = 400 } = {}) {
  const seen = new Map();
  const failures = [];
  const queue = starts.map((p) => [p, "(start)"]);
  while (queue.length && seen.size < max) {
    const [path, from] = queue.shift();
    if (seen.has(path)) continue;
    const res = await fetchImpl(origin + path, { redirect: "manual" });
    seen.set(path, res.status);
    if (res.status >= 300 && res.status < 400) {
      const loc = res.headers.get("location");
      const target = loc ? internalPath(loc, origin + path, origin) : null;
      if (redirects[path] !== undefined && target === redirects[path]) { if (target) queue.push([target, path]); continue; }
      failures.push({ path, status: res.status, from, location: loc });
      continue;
    }
    if (res.status !== 200) { failures.push({ path, status: res.status, from }); continue; }
    const type = res.headers.get("content-type") || "";
    if (!type.includes("text/html")) { await res.arrayBuffer(); continue; }
    const html = await res.text();
    for (const href of extractLinks(html)) {
      const p = internalPath(href, origin + path, origin);
      if (p && !seen.has(p)) queue.push([p, path]);
    }
  }
  return { pages: seen, failures };
}
