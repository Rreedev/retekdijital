import { analyseSite } from "../../lib/analyze.js";
import { rateLimit } from "../../lib/rate-limit.js";
import { getClientIP, isSameOrigin, json, sha256 } from "../../lib/http.js";

function hex(bytes) {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export async function onRequestPost({ request, env }) {
  if (!isSameOrigin(request)) {
    return json({ ok: false, error: "Bu istek kabul edilmedi." }, 403);
  }

  let raw;
  try {
    raw = await request.text();
  } catch {
    return json({ ok: false, error: "İstek okunamadı." }, 400);
  }
  if (raw.length > 4096) return json({ ok: false, error: "İstek çok büyük." }, 413);

  let body;
  try {
    body = JSON.parse(raw);
  } catch {
    return json({ ok: false, error: "Geçersiz istek." }, 400);
  }
  if (!body || typeof body !== "object") return json({ ok: false, error: "Geçersiz istek." }, 400);

  // Honeypot + minimum time on form: bots usually fill or submit instantly.
  if (body.website) return json({ ok: false, error: "İstek kabul edilmedi." }, 400);
  const startedAt = Number(body.startedAt || 0);
  if (startedAt && Date.now() - startedAt < 700) {
    return json({ ok: false, error: "Lütfen bir saniye bekleyip tekrar deneyin." }, 429);
  }

  const url = typeof body.url === "string" ? body.url.trim() : "";
  if (!url || url.length > 2048) return json({ ok: false, error: "Geçerli bir site adresi yazın." }, 400);

  const ip = getClientIP(request);
  const kv = env.RETEK_CONTENT;

  /* Cached results are free: return them before spending rate-limit budget
     or a DeepSeek call. */
  let cacheKey = "";
  let lockKey = "";
  if (kv) {
    try {
      const digest = hex(await sha256(url.toLowerCase()));
      cacheKey = "analysis:" + digest;
      lockKey = "analysis-lock:" + digest;
      const cached = await kv.get(cacheKey, "json");
      if (cached && cached.ok) {
        return json({ ...cached, cached: true }, 200, { "Cache-Control": "no-store" });
      }
    } catch {
      cacheKey = "";
      lockKey = "";
    }
  }

  /* Only uncached analyses consume the protected DeepSeek budget. */
  const perHour = await rateLimit(kv, "analyze:hour:" + ip, 2, 3600);
  if (!perHour.allowed) {
    return json(
      { ok: false, error: "Saatlik analiz limitine ulaştınız. Lütfen daha sonra tekrar deneyin.", retryAfter: perHour.reset },
      429,
      { "Retry-After": String(perHour.reset) }
    );
  }
  const perDay = await rateLimit(kv, "analyze:day:" + ip, 5, 86400);
  if (!perDay.allowed) {
    return json(
      { ok: false, error: "Günlük analiz limitine ulaştınız.", retryAfter: perDay.reset },
      429,
      { "Retry-After": String(perDay.reset) }
    );
  }
  const globalHour = await rateLimit(kv, "analyze:global:hour", 20, 3600);
  if (!globalHour.allowed) {
    return json(
      { ok: false, error: "Analiz servisi şu an yoğun. Lütfen biraz sonra tekrar deneyin.", retryAfter: globalHour.reset },
      429,
      { "Retry-After": String(globalHour.reset) }
    );
  }
  const globalDay = await rateLimit(kv, "analyze:global:day", 50, 86400);
  if (!globalDay.allowed) {
    return json(
      { ok: false, error: "Analiz servisi bugünlük doldu. Yarın tekrar deneyin." },
      429
    );
  }

  if (kv && lockKey) {
    try {
      const locked = await kv.get(lockKey);
      if (locked) {
        return json(
          { ok: false, error: "Bu site için analiz devam ediyor. Birkaç saniye sonra tekrar deneyin." },
          429
        );
      }
      await kv.put(lockKey, "1", { expirationTtl: 60 });
    } catch {
      // A lock failure must not block the analysis.
    }
  }

  let result;
  try {
    result = await analyseSite(url, env);
  } finally {
    if (kv && lockKey) {
      try {
        await kv.delete(lockKey);
      } catch {
        // Ignore lock cleanup errors.
      }
    }
  }

  if (result.ok && kv && cacheKey) {
    try {
      await kv.put(cacheKey, JSON.stringify(result), { expirationTtl: 12 * 60 * 60 });
    } catch {
      // Cache failure must not break the response.
    }
  }
  return json(result);
}
