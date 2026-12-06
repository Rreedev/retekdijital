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
  const perHour = await rateLimit(kv, "analyze:hour:" + ip, 3, 3600);
  if (!perHour.allowed) {
    return json(
      { ok: false, error: "Saatlik analiz limitine ulaştınız. Lütfen daha sonra tekrar deneyin.", retryAfter: perHour.reset },
      429,
      { "Retry-After": String(perHour.reset) }
    );
  }
  const perDay = await rateLimit(kv, "analyze:day:" + ip, 10, 86400);
  if (!perDay.allowed) {
    return json(
      { ok: false, error: "Günlük analiz limitine ulaştınız.", retryAfter: perDay.reset },
      429,
      { "Retry-After": String(perDay.reset) }
    );
  }
  const global = await rateLimit(kv, "analyze:global:day", 100, 86400);
  if (!global.allowed) {
    return json(
      { ok: false, error: "Analiz servisi bugünlük doldu. Yarın tekrar deneyin." },
      429
    );
  }

  let cacheKey = "";
  if (kv) {
    try {
      cacheKey = "analysis:" + hex(await sha256(url.toLowerCase()));
      const cached = await kv.get(cacheKey, "json");
      if (cached && cached.ok) {
        return json({ ...cached, cached: true }, 200, { "Cache-Control": "no-store" });
      }
    } catch {
      cacheKey = "";
    }
  }

  const result = await analyseSite(url, env);
  if (result.ok && kv && cacheKey) {
    try {
      await kv.put(cacheKey, JSON.stringify(result), { expirationTtl: 12 * 60 * 60 });
    } catch {
      // Cache failure must not break the response.
    }
  }
  return json(result);
}
