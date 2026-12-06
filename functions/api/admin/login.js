import {
  constantEqual,
  createSessionCookie,
  getClientIP,
  isSameOrigin,
  json
} from "../../../lib/http.js";
import { rateLimit } from "../../../lib/rate-limit.js";

export async function onRequestPost({ request, env }) {
  if (!isSameOrigin(request)) {
    return json({ ok: false, error: "Bu istek kabul edilmedi." }, 403);
  }
  if (!env.ADMIN_PASSWORD || !env.ADMIN_SESSION_SECRET) {
    return json({ ok: false, error: "Yönetici girişi yapılandırılmadı." }, 503);
  }

  const ip = getClientIP(request);
  const limit = await rateLimit(env.RETEK_CONTENT, "login:" + ip, 5, 900);
  if (!limit.allowed) {
    return json(
      { ok: false, error: "Çok fazla deneme. 15 dakika sonra tekrar deneyin.", retryAfter: limit.reset },
      429
    );
  }

  let raw;
  try {
    raw = await request.text();
  } catch {
    return json({ ok: false, error: "İstek okunamadı." }, 400);
  }
  if (raw.length > 2048) return json({ ok: false, error: "İstek çok büyük." }, 413);

  let body;
  try {
    body = JSON.parse(raw);
  } catch {
    return json({ ok: false, error: "Geçersiz istek." }, 400);
  }

  const password = body && typeof body.password === "string" ? body.password : "";
  if (!password || password.length > 200) {
    return json({ ok: false, error: "Şifre hatalı." }, 401);
  }

  const matches = await constantEqual(password, env.ADMIN_PASSWORD);
  if (!matches) {
    return json({ ok: false, error: "Şifre hatalı." }, 401);
  }

  const secure = new URL(request.url).protocol === "https:";
  const cookie = await createSessionCookie(env, secure);
  return json({ ok: true }, 200, { "Set-Cookie": cookie });
}
