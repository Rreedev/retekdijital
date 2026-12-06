import { CONTENT_DEFAULT, CONTENT_TEXTS } from "./content-defaults.js";

const KEY = "site:content";
const MAX_TEXT = 1600;
const MAX_REFS = 12;

function cleanText(value, fallback) {
  if (typeof value !== "string") return fallback;
  return value
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "")
    .trim()
    .slice(0, MAX_TEXT);
}

function safeUrl(value, fallback) {
  if (typeof value !== "string") return fallback;
  const url = value.trim();
  if (/^https?:\/\//i.test(url)) return url.slice(0, 500);
  if (url.startsWith("/") || url.startsWith("assets/")) return url.slice(0, 500);
  return fallback;
}

export function normalizeContent(raw) {
  const source = raw && typeof raw === "object" ? raw : {};
  const sourceTexts = source.texts && typeof source.texts === "object" ? source.texts : {};
  const texts = {};
  for (const key of Object.keys(CONTENT_TEXTS)) {
    texts[key] = cleanText(sourceTexts[key], CONTENT_TEXTS[key]);
  }

  const refs = Array.isArray(source.refs) ? source.refs.slice(0, MAX_REFS) : [];
  const normalizedRefs = refs
    .map((ref, index) => {
      const fallback = CONTENT_DEFAULT.refs[index] || {
        title: "",
        tag: "",
        description: "",
        url: "https://",
        image: ""
      };
      return {
        title: cleanText(ref && ref.title, fallback.title).slice(0, 90),
        tag: cleanText(ref && ref.tag, fallback.tag).slice(0, 60),
        description: cleanText(ref && ref.description, fallback.description).slice(0, 260),
        url: safeUrl(ref && ref.url, fallback.url),
        image: safeUrl(ref && ref.image, fallback.image)
      };
    })
    .filter((ref) => ref.title && ref.url);

  return {
    texts,
    refs: normalizedRefs.length ? normalizedRefs : CONTENT_DEFAULT.refs,
    updatedAt: typeof source.updatedAt === "string" ? source.updatedAt : null
  };
}

export async function getContent(env) {
  const fallback = normalizeContent(CONTENT_DEFAULT);
  if (!env || !env.RETEK_CONTENT) return fallback;
  try {
    const stored = await env.RETEK_CONTENT.get(KEY, "json");
    if (!stored) return fallback;
    return normalizeContent(stored);
  } catch {
    return fallback;
  }
}

export async function saveContent(env, content) {
  if (!env || !env.RETEK_CONTENT) {
    throw new Error("İçerik deposu (RETEK_CONTENT) bağlı değil.");
  }
  const normalized = normalizeContent(content);
  normalized.updatedAt = new Date().toISOString();
  await env.RETEK_CONTENT.put(KEY, JSON.stringify(normalized));
  return normalized;
}
