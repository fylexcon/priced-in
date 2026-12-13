// Small-sample inference for the study. Pure and deterministic; tested by lib/stats.test.mjs.
// Sign test: is "moved more after" more common than a coin flip would give?
// Bootstrap: how wide is the plausible range for a median, given only these events?

/** log of n choose k, exact enough for n up to a few thousand. */
function logChoose(n, k) {
  let s = 0;
  for (let i = 1; i <= k; i++) s += Math.log(n - k + i) - Math.log(i);
  return s;
}

/**
 * Exact binomial sign test. `wins` events moved more after, `losses` moved more before; ties are dropped.
 * Returns one-sided p (P[X >= wins] under p = 0.5) and two-sided p (doubled, capped at 1).
 */
export function signTest(wins, losses) {
  const n = wins + losses;
  if (!Number.isInteger(wins) || !Number.isInteger(losses) || wins < 0 || losses < 0 || n === 0) {
    return { n: 0, wins: 0, oneSided: null, twoSided: null };
  }
  let tail = 0;
  for (let k = wins; k <= n; k++) tail += Math.exp(logChoose(n, k) - n * Math.LN2);
  const lower = (() => {
    let t = 0;
    for (let k = 0; k <= wins; k++) t += Math.exp(logChoose(n, k) - n * Math.LN2);
    return t;
  })();
  const oneSided = Math.min(1, tail);
  const twoSided = Math.min(1, 2 * Math.min(tail, lower));
  return { n, wins, oneSided, twoSided };
}

/** Deterministic PRNG so the published interval never changes between builds of the same data. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function median(values) {
  const v = values.filter((x) => typeof x === "number" && Number.isFinite(x)).sort((a, b) => a - b);
  if (!v.length) return null;
  const m = v.length >> 1;
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
}

/** Percentile bootstrap interval for the median. Returns null bounds for fewer than 3 values. */
export function bootstrapMedianCI(values, { iterations = 4000, level = 0.95, seed = 20261213 } = {}) {
  const v = values.filter((x) => typeof x === "number" && Number.isFinite(x));
  if (v.length < 3) return { median: median(v), low: null, high: null, n: v.length };
  const rand = mulberry32(seed);
  const meds = new Array(iterations);
  const sample = new Array(v.length);
  for (let i = 0; i < iterations; i++) {
    for (let j = 0; j < v.length; j++) sample[j] = v[Math.floor(rand() * v.length)];
    meds[i] = median(sample);
  }
  meds.sort((a, b) => a - b);
  const lo = Math.floor(((1 - level) / 2) * iterations);
  const hi = Math.min(iterations - 1, Math.ceil((1 - (1 - level) / 2) * iterations) - 1);
  return { median: median(v), low: meds[lo], high: meds[hi], n: v.length };
}

const isNum = (x) => typeof x === "number" && Number.isFinite(x);

/**
 * The paired comparison for a set of events: how many moved more after than before (by size), the sign test,
 * and bootstrap intervals for the median 1h-before and 1h-after returns and for the median of |after| - |before|.
 */
export function pairedInference(events) {
  const pairs = events.filter((e) => isNum(e?.returns?.pre_1h) && isNum(e?.returns?.post_1h));
  let wins = 0, losses = 0;
  for (const e of pairs) {
    const a = Math.abs(e.returns.post_1h), b = Math.abs(e.returns.pre_1h);
    if (a > b) wins++;
    else if (b > a) losses++;
  }
  return {
    pairs: pairs.length,
    after: wins,
    before: losses,
    sign: signTest(wins, losses),
    pre: bootstrapMedianCI(pairs.map((e) => e.returns.pre_1h)),
    post: bootstrapMedianCI(pairs.map((e) => e.returns.post_1h)),
    sizeGap: bootstrapMedianCI(pairs.map((e) => Math.abs(e.returns.post_1h) - Math.abs(e.returns.pre_1h))),
  };
}

/**
 * Marks each event whose Solana mint already appears in an earlier event from another exchange in the sample.
 * Such "follow-on" listings reach a market that has already seen one Korean listing notice for the token.
 */
export function priorListings(events) {
  const byMint = new Map();
  for (const e of events) {
    if (!e?.mint) continue;
    if (!byMint.has(e.mint)) byMint.set(e.mint, []);
    byMint.get(e.mint).push(e);
  }
  const prior = new Map();
  for (const e of events) {
    const earlier = (byMint.get(e?.mint) ?? [])
      .filter((o) => o !== e && (o.exchange || "Upbit") !== (e.exchange || "Upbit") && Date.parse(o.t) < Date.parse(e.t))
      .sort((a, b) => Date.parse(a.t) - Date.parse(b.t));
    if (earlier.length) prior.set(e.slug, earlier[0]);
  }
  return prior;
}

/**
 * Placebo test against each pool's own earlier hours. If the hour after detection were just another hour,
 * its size would rank uniformly among the event's n control hours, so the chance it beats at least
 * ceil(level * n) of them is (n + 1 - k) / (n + 1). Ties count against beating, so this is conservative.
 * The events are independent but have different n, so the count of hits follows a Poisson-binomial law;
 * p is the exact chance of at least as many hits as observed.
 * `rows` are { count, below } pairs as computeControls returns them (below = controls strictly smaller).
 */
export function placeboTest(rows, level = 0.9) {
  const probs = [];
  let hits = 0;
  for (const r of rows) {
    const n = r?.count;
    if (!Number.isInteger(n) || n <= 0 || !Number.isInteger(r?.below)) continue;
    const k = Math.ceil(level * n);
    probs.push((n + 1 - k) / (n + 1));
    if (r.below >= k) hits++;
  }
  // dist[j] = P(exactly j hits so far)
  let dist = [1];
  for (const q of probs) {
    const next = new Array(dist.length + 1).fill(0);
    for (let j = 0; j < dist.length; j++) {
      next[j] += dist[j] * (1 - q);
      next[j + 1] += dist[j] * q;
    }
    dist = next;
  }
  const p = probs.length ? Math.min(1, dist.slice(hits).reduce((a, b) => a + b, 0)) : null;
  const expected = probs.reduce((a, b) => a + b, 0);
  return { n: probs.length, hits, expected, p, level };
}
