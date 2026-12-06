import { getContent, saveContent } from "../../../lib/content.js";
import { isAdmin, isSameOrigin, json } from "../../../lib/http.js";

export async function onRequestGet({ request, env }) {
  if (!(await isAdmin(request, env))) {
    return json({ ok: false, error: "Yetkisiz." }, 401);
  }
  return json({ ok: true, content: await getContent(env) });
}

export async function onRequestPut({ request, env }) {
  if (!(await isAdmin(request, env))) {
    return json({ ok: false, error: "Yetkisiz." }, 401);
  }
  if (!isSameOrigin(request)) {
    return json({ ok: false, error: "Bu istek kabul edilmedi." }, 403);
  }

  let raw;
  try {
    raw = await request.text();
  } catch {
    return json({ ok: false, error: "İstek okunamadı." }, 400);
  }
  if (raw.length > 64000) return json({ ok: false, error: "İçerik çok büyük." }, 413);

  let body;
  try {
    body = JSON.parse(raw);
  } catch {
    return json({ ok: false, error: "Geçersiz içerik." }, 400);
  }

  try {
    const saved = await saveContent(env, body);
    return json({ ok: true, content: saved });
  } catch (error) {
    return json({ ok: false, error: error.message || "Kaydedilemedi." }, 500);
  }
}
