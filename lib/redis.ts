import Redis from "ioredis";

let redis: Redis | null = null;

export function getRedis(): Redis {
  if (redis) return redis;
  const url = process.env.REDIS_URL;
  if (!url) throw new Error("REDIS_URL env var is not set");
  redis = new Redis(url, {
    maxRetriesPerRequest: 3,
    retryStrategy(times) {
      return Math.min(times * 200, 5000);
    },
    lazyConnect: true,
  });
  redis.on("error", (err: Error) => {
    console.error("[Redis] connection error:", err.message);
  });
  return redis;
}

export async function cacheGet<T>(
  key: string,
  ttlSeconds: number,
  fetcher: () => Promise<T>
): Promise<T> {
  const r = getRedis();
  try {
    const cached = await r.get(key);
    if (cached !== null) return JSON.parse(cached) as T;
  } catch {
    // fall through
  }
  const value = await fetcher();
  try {
    await r.set(key, JSON.stringify(value), "EX", ttlSeconds);
  } catch {
    // best-effort
  }
  return value;
}

export async function cacheDel(pattern: string): Promise<void> {
  const r = getRedis();
  try {
    if (pattern.includes("*")) {
      const keys = await r.keys(pattern);
      if (keys.length > 0) await r.del(...keys);
    } else {
      await r.del(pattern);
    }
  } catch {
    // best-effort
  }
}
