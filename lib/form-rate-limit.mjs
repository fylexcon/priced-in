import { createHmac, randomBytes } from "node:crypto";
import { isIP } from "node:net";

const WINDOW = 600;
const DAY = 86400;
const MAX_LOCAL_KEYS = 2048;

// Check both limits before consuming capacity. One Redis operation keeps concurrent
// submissions from passing the same budget check and gives every key an expiry.
const RESERVE = `
local retry = 0
for i, key in ipairs(KEYS) do
  local count = tonumber(redis.call("GET", key) or "0")
  if count >= tonumber(ARGV[i * 2 - 1]) then
    retry = math.max(retry, redis.call("TTL", key), 1)
  end
end
if retry > 0 then return retry end
for i, key in ipairs(KEYS) do
  if redis.call("INCR", key) == 1 then
    redis.call("EXPIRE", key, tonumber(ARGV[i * 2]))
  end
end
return 0
`;

function redisConfig(env) {
  const pairs = [
    [env.UPSTASH_REDIS_REST_URL, env.UPSTASH_REDIS_REST_TOKEN],
    [env.KV_REST_API_URL, env.KV_REST_API_TOKEN],
  ];
  for (const [url, token] of pairs) {
    if (url?.trim() && token?.trim()) {
      const endpoint = new URL(url.trim());
      if (endpoint.protocol !== "https:" || endpoint.username || endpoint.password) {
        throw new Error("Rate limiter requires an HTTPS endpoint");
      }
      return { url: endpoint.origin, token: token.trim() };
    }
  }
  if (pairs.some((pair) => pair.some((value) => value?.trim()))) throw new Error("Incomplete rate limiter credentials");
  return null;
}

function reserveLocally(counters, limits, time) {
  for (const [key, counter] of counters) {
    if (counter.expires <= time) counters.delete(key);
  }

  let retry = 0;
  let newKeys = 0;
  for (const { key, max } of limits) {
    const counter = counters.get(key);
    if (!counter) newKeys += 1;
    else if (counter.count >= max) retry = Math.max(retry, counter.expires - time);
  }
  if (retry > 0) return retry;
  if (counters.size + newKeys > MAX_LOCAL_KEYS) return WINDOW;

  for (const { key, seconds } of limits) {
    const counter = counters.get(key);
    if (counter) counter.count += 1;
    else counters.set(key, { count: 1, expires: time + seconds });
  }
  return 0;
}

async function reserveInRedis(redis, limits, fetchImpl) {
  const command = [
    "EVAL", RESERVE, limits.length, ...limits.map(({ key }) => key),
    ...limits.flatMap(({ max, seconds }) => [max, seconds]),
  ];
  const response = await fetchImpl(redis.url, {
    method: "POST",
    headers: { authorization: `Bearer ${redis.token}`, "content-type": "application/json" },
    body: JSON.stringify(command),
    redirect: "error",
    signal: AbortSignal.timeout(4000),
  });
  if (!response.ok) throw new Error("Rate limiter unavailable");
  const data = await response.json();
  if (data?.error || !Number.isSafeInteger(data?.result) || data.result < 0) {
    throw new Error("Invalid rate limiter response");
  }
  return data.result;
}

export function clientAddress(request, env) {
  if (env.VERCEL !== "1") return null;
  const address = request.headers.get("x-vercel-forwarded-for")?.trim();
  return address && isIP(address) ? address.toLowerCase() : null;
}

/** Returns the wait in seconds, or zero when the submission has a reserved slot. */
export function createFormRateLimiter({ env = process.env, fetchImpl = fetch, now = Date.now } = {}) {
  let redis;
  try {
    redis = redisConfig(env);
  } catch (error) {
    return async () => { throw error; };
  }
  const hmacKey = redis?.token || randomBytes(32);
  // A Redis Cluster hash tag keeps both keys for each reservation in one slot.
  const namespace = `{priced-in:forms:${env.VERCEL_ENV || "local"}}`;
  const local = new Map();
  const configuredCap = Number(env.FEEDBACK_DAILY_LIMIT);
  const dailyCap = Number.isSafeInteger(configuredCap) && configuredCap > 0 ? configuredCap : 50;

  return async function reserve(endpoint, address) {
    const client = createHmac("sha256", hmacKey).update(address || "unknown").digest("hex");
    const limits = [{ key: `${namespace}:${endpoint}:${client}`, max: 5, seconds: WINDOW }];
    if (endpoint === "feedback") limits.push({ key: `${namespace}:feedback:daily`, max: dailyCap, seconds: DAY });
    return redis
      ? reserveInRedis(redis, limits, fetchImpl)
      : reserveLocally(local, limits, Math.floor(now() / 1000));
  };
}
