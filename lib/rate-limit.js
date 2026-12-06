import { sha256 } from "./http.js";

function hex(bytes) {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * Fixed-window rate limit backed by Workers KV.
 * Returns { allowed, remaining, reset } and never throws if KV is missing.
 */
export async function rateLimit(kv, key, limit, windowSeconds) {
  if (!kv) return { allowed: true, remaining: limit, reset: 0 };

  const now = Math.floor(Date.now() / 1000);
  const bucket = Math.floor(now / windowSeconds);
  const digest = hex(await sha256(key));
  const storageKey = `rl:${digest}:${bucket}`;

  try {
    const current = Number((await kv.get(storageKey)) || 0);
    if (current >= limit) {
      return { allowed: false, remaining: 0, reset: (bucket + 1) * windowSeconds - now };
    }
    await kv.put(storageKey, String(current + 1), {
      expirationTtl: windowSeconds + 120
    });
    return { allowed: true, remaining: Math.max(0, limit - current - 1), reset: (bucket + 1) * windowSeconds - now };
  } catch {
    return { allowed: true, remaining: limit, reset: 0 };
  }
}
