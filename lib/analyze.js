const BOT_UA =
  "Mozilla/5.0 (compatible; RetekSEOBot/1.0; +https://retekdjital.com/analiz)";
const MAX_HTML_BYTES = 320000;
const MAIN_TIMEOUT = 10000;
const AUX_TIMEOUT = 5000;
const AI_BOTS = ["GPTBot", "ClaudeBot", "PerplexityBot", "Google-Extended"];

function decodeEntities(value) {
  if (!value) return "";
  return String(value)
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, num) => String.fromCodePoint(Number(num)))
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&hellip;/gi, "…");
}

function stripTags(html) {
  return decodeEntities(String(html || "").replace(/<[^>]*>/g, " "));
}

function attr(tag, name) {
  const match = String(tag).match(
    new RegExp(name + "\\s*=\\s*(?:\"([^\"]*)\"|'([^']*)'|([^\\s>]+))", "i")
  );
  return match ? decodeEntities(match[1] ?? match[2] ?? match[3] ?? "") : null;
}

function metaMap(html) {
  const map = {};
  for (const match of html.matchAll(/<meta\b[^>]*>/gi)) {
    const tag = match[0];
    const key = (attr(tag, "name") || attr(tag, "property") || "").toLowerCase();
    const content = attr(tag, "content");
    if (key && content != null) map[key] = content.trim();
  }
  return map;
}

function linkMap(html) {
  const map = {};
  for (const match of html.matchAll(/<link\b[^>]*>/gi)) {
    const tag = match[0];
    const rel = (attr(tag, "rel") || "").toLowerCase().trim();
    const href = attr(tag, "href");
    if (!rel || !href) continue;
    for (const part of rel.split(/\s+/)) {
      if (!map[part]) map[part] = href;
    }
  }
  return map;
}

function collectSchemaTypes(value, out) {
  if (!value) return;
  if (Array.isArray(value)) {
    value.slice(0, 30).forEach((item) => collectSchemaTypes(item, out));
    return;
  }
  if (typeof value !== "object") return;
  const type = value["@type"];
  if (type) {
    for (const item of Array.isArray(type) ? type : [type]) {
      if (typeof item === "string") out.add(item);
    }
  }
  for (const key of Object.keys(value).slice(0, 30)) {
    if (key === "@context") continue;
    collectSchemaTypes(value[key], out);
  }
}

function parseJsonLd(html) {
  const types = new Set();
  const raw = [];
  for (const match of html.matchAll(
    /<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi
  )) {
    const text = match[1].trim();
    if (!text) continue;
    raw.push(text);
    try {
      collectSchemaTypes(JSON.parse(text), types);
    } catch {
      // Ignore malformed JSON-LD blocks.
    }
  }
  return { types: Array.from(types), raw };
}

function visibleText(html) {
  return stripTags(
    html
      .replace(/<script\b[\s\S]*?<\/script>/gi, " ")
      .replace(/<style\b[\s\S]*?<\/style>/gi, " ")
      .replace(/<noscript\b[\s\S]*?<\/noscript>/gi, " ")
      .replace(/<svg\b[\s\S]*?<\/svg>/gi, " ")
      .replace(/<!--[\s\S]*?-->/g, " ")
  )
    .replace(/\s+/g, " ")
    .trim();
}

function countMatches(html, regex) {
  return (html.match(regex) || []).length;
}

function normaliseInput(input, allowLocal) {
  let value = String(input || "").trim();
  if (!value) throw new Error("Bir site adresi yazın.");
  if (!/^https?:\/\//i.test(value)) value = "https://" + value;
  const url = new URL(value);
  if (!/^https?:$/.test(url.protocol)) throw new Error("Yalnızca http/https adresleri analiz edilir.");
  if (url.username || url.password) throw new Error("Adreste kullanıcı bilgisi olamaz.");
  if (url.port && !["80", "443", "4173", "4174"].includes(url.port)) {
    throw new Error("Yalnızca 80/443 portları desteklenir.");
  }
  if (!allowLocal && !url.hostname.includes(".")) throw new Error("Geçerli bir alan adı yazın.");
  if (url.hostname.length > 253) throw new Error("Alan adı çok uzun.");
  if (!allowLocal && /^[\d.]+$/.test(url.hostname)) throw new Error("IP adresi yerine alan adı kullanın.");
  if (!allowLocal && isPrivateHost(url.hostname)) throw new Error("Bu adres analiz edilemez.");
  url.hash = "";
  if (url.toString().length > 2048) throw new Error("Adres çok uzun.");
  return url;
}

function isPrivateHost(host) {
  const value = String(host || "").toLowerCase();
  if (
    value === "localhost" ||
    value.endsWith(".local") ||
    value.endsWith(".internal") ||
    value === "metadata.google.internal" ||
    value === "169.254.169.254"
  ) {
    return true;
  }
  const ipv4 = value.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4) {
    const [a, b] = ipv4.slice(1).map(Number);
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
  }
  if (value === "::1" || value.startsWith("fc") || value.startsWith("fd") || value.startsWith("fe80")) {
    return true;
  }
  return false;
}

async function readLimited(response, maxBytes) {
  if (!response.body) {
    const text = await response.text();
    return { text: text.slice(0, maxBytes), bytes: text.length };
  }
  const reader = response.body.getReader();
  const chunks = [];
  let total = 0;
  let truncated = false;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    const remaining = maxBytes - total;
    if (remaining <= 0) {
      truncated = true;
      break;
    }
    if (value.length > remaining) {
      chunks.push(value.slice(0, remaining));
      total += remaining;
      truncated = true;
      break;
    }
    chunks.push(value);
    total += value.length;
  }
  const merged = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.length;
  }
  return { text: new TextDecoder("utf-8").decode(merged), bytes: total, truncated };
}

async function timedFetch(url, timeout, options = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  try {
    return await fetch(url, {
      redirect: "follow",
      ...options,
      signal: controller.signal
    });
  } finally {
    clearTimeout(timer);
  }
}

async function fetchAux(url, timeout = AUX_TIMEOUT, allowLocal = false) {
  try {
    const parsed = new URL(url);
    if (!/^https?:$/.test(parsed.protocol) || (!allowLocal && isPrivateHost(parsed.hostname))) {
      return { ok: false, status: 0, text: "" };
    }
    const response = await timedFetch(url, timeout, {
      headers: {
        "User-Agent": BOT_UA,
        Accept: "text/plain, application/xml, text/xml, */*"
      }
    });
    if (!response.ok) return { ok: false, status: response.status, text: "" };
    const { text } = await readLimited(response, 80000);
    return { ok: true, status: response.status, text };
  } catch {
    return { ok: false, status: 0, text: "" };
  }
}

function check(key, category, weight, status, label, detail, fix) {
  return { key, category, weight, status, label, detail, fix };
}

function pointsFor(status) {
  if (status === "pass") return 1;
  if (status === "warn") return 0.5;
  return 0;
}

function scoreChecks(checks) {
  const groups = { seo: 0, geo: 0 };
  const totals = { seo: 0, geo: 0 };
  for (const item of checks) {
    totals[item.category] += item.weight;
    groups[item.category] += item.weight * pointsFor(item.status);
  }
  return {
    seo: Math.round((groups.seo / (totals.seo || 1)) * 100),
    geo: Math.round((groups.geo / (totals.geo || 1)) * 100)
  };
}

function aiBotReport(robotsText) {
  const text = String(robotsText || "");
  return AI_BOTS.map((bot) => {
    const blockRegex = new RegExp(
      "User-agent:\\s*" + bot + "\\s*[\\s\\S]*?(?=\\n\\s*User-agent:|$)",
      "i"
    );
    const block = text.match(blockRegex);
    const mentioned = Boolean(block);
    const blocked = Boolean(block && /Disallow:\s*\/\s*(\r?\n|$)/i.test(block[0]));
    return { bot, mentioned, allowed: !blocked };
  });
}

function titleStatus(title) {
  const length = title.length;
  if (length >= 30 && length <= 65) return "pass";
  if (length >= 15 && length <= 80) return "warn";
  return "fail";
}

function descriptionStatus(description) {
  const length = description.length;
  if (length >= 70 && length <= 160) return "pass";
  if (length >= 40 && length <= 200) return "warn";
  return "fail";
}

function textLengthBucket(value) {
  const length = String(value || "").length;
  return length;
}

export async function analyseSite(input, env) {
  const allowLocal = Boolean(env && env.ALLOW_LOCAL_ANALYSIS === "1");
  let target;
  try {
    target = normaliseInput(input, allowLocal);
  } catch (error) {
    return { ok: false, error: error.message };
  }

  const started = Date.now();
  let page;
  try {
    const response = await timedFetch(target.toString(), MAIN_TIMEOUT, {
      headers: {
        "User-Agent": BOT_UA,
        Accept: "text/html,application/xhtml+xml",
        "Accept-Language": "tr-TR,tr;q=0.9,en;q=0.7"
      }
    });
    if (!response.ok) {
      return { ok: false, error: "Site " + response.status + " yanıtı döndürdü." };
    }
    const finalUrl = new URL(response.url || target.toString());
    if (!allowLocal && isPrivateHost(finalUrl.hostname)) {
      return { ok: false, error: "Yönlendirme güvenli olmayan bir adrese gidiyor." };
    }
    const contentType = (response.headers.get("content-type") || "").toLowerCase();
    if (!contentType.includes("text/html")) {
      return { ok: false, error: "Adres HTML bir sayfa döndürmüyor." };
    }
    const limited = await readLimited(response, MAX_HTML_BYTES);
    page = {
      html: limited.text,
      bytes: limited.bytes,
      truncated: limited.truncated,
      headers: response.headers,
      finalUrl,
      status: response.status
    };
  } catch (error) {
    const message = error && error.name === "AbortError" ? "Site zaman aşımına uğradı." : "Siteye ulaşılamadı.";
    return { ok: false, error: message };
  }

  const html = page.html;
  const meta = metaMap(html);
  const links = linkMap(html);
  const titleMatch = html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleMatch ? stripTags(titleMatch[1]).replace(/\s+/g, " ").trim() : "";
  const description = meta["description"] || "";
  const h1s = Array.from(html.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi)).map((m) => stripTags(m[1]).trim()).filter(Boolean);
  const h2s = Array.from(html.matchAll(/<h2\b[^>]*>([\s\S]*?)<\/h2>/gi)).map((m) => stripTags(m[1]).trim()).filter(Boolean);
  const images = Array.from(html.matchAll(/<img\b[^>]*>/gi)).map((m) => ({
    alt: attr(m[0], "alt"),
    src: attr(m[0], "src")
  }));
  const anchors = Array.from(html.matchAll(/<a\b[^>]*href=["']([^"']+)["'][^>]*>/gi)).map((m) => m[1]);
  const text = visibleText(html);
  const words = text ? text.split(/\s+/).filter(Boolean).length : 0;
  const jsonLd = parseJsonLd(html);
  const schemaTypes = jsonLd.types;
  const canonical = links.canonical || "";
  const robotsMeta = (meta["robots"] || "").toLowerCase();
  const viewport = meta["viewport"] || "";
  const lang = (html.match(/<html\b[^>]*lang=["']([^"']+)["']/i) || [])[1] || "";
  const author = meta["author"] || meta["article:author"] || "";
  const published = meta["article:published_time"] || meta["date"] || "";
  const modified = meta["article:modified_time"] || "";
  const hreflangCount = countMatches(html, /hreflang=["'][^"']+["']/gi);
  const og = Object.keys(meta).filter((key) => key.startsWith("og:"));
  const twitter = Object.keys(meta).filter((key) => key.startsWith("twitter:"));
  const altCount = images.filter((img) => img.alt != null).length;
  const altRatio = images.length ? altCount / images.length : 1;
  const internalLinks = anchors.filter((href) => {
    try {
      const url = new URL(href, page.finalUrl);
      return url.hostname === page.finalUrl.hostname;
    } catch {
      return false;
    }
  }).length;
  const externalLinks = anchors.filter((href) => {
    try {
      const url = new URL(href, page.finalUrl);
      return url.hostname !== page.finalUrl.hostname;
    } catch {
      return false;
    }
  }).length;
  const hasHsts = Boolean(page.headers.get("strict-transport-security"));

  const origin = page.finalUrl.origin;
  const [robotsFile, llmsFile] = await Promise.all([
    fetchAux(origin + "/robots.txt", AUX_TIMEOUT, allowLocal),
    fetchAux(origin + "/llms.txt", AUX_TIMEOUT, allowLocal)
  ]);
  const sitemapFromRobots = (robotsFile.text.match(/Sitemap:\s*(\S+)/i) || [])[1];
  let sitemap = await fetchAux(sitemapFromRobots || origin + "/sitemap.xml", AUX_TIMEOUT, allowLocal);
  if (!sitemap.ok && sitemapFromRobots) sitemap = await fetchAux(origin + "/sitemap.xml", AUX_TIMEOUT, allowLocal);
  const aiBots = aiBotReport(robotsFile.text);
  const aiAllowed = aiBots.filter((bot) => bot.allowed).length;
  const faqSchema = schemaTypes.some((type) => /FAQPage|QAPage/i.test(type));
  const questionHeadings = h2s.filter((heading) => heading.includes("?")).length;
  const entitySchema = schemaTypes.some((type) =>
    /Organization|LocalBusiness|Corporation|Person|WebSite|Store|ProfessionalService/i.test(type)
  );
  const sameAs = /"sameAs"\s*:/i.test(html);
  const articleSchema = schemaTypes.some((type) => /Article|BlogPosting|NewsArticle/i.test(type));
  const structuredAny = schemaTypes.length > 0;

  const checks = [];
  checks.push(
    check(
      "title",
      "seo",
      12,
      title ? titleStatus(title) : "fail",
      "Başlık etiketi",
      title ? `${title.length} karakter: ${title}` : "Title etiketi bulunamadı.",
      "30–65 karakter arası, marka + ana hizmet içeren benzersiz bir başlık kullanın."
    )
  );
  checks.push(
    check(
      "description",
      "seo",
      12,
      description ? descriptionStatus(description) : "fail",
      "Meta açıklama",
      description ? `${description.length} karakter.` : "Meta description yok.",
      "70–160 karakter arası, tıklama getiren bir açıklama yazın."
    )
  );
  checks.push(
    check(
      "h1",
      "seo",
      10,
      h1s.length === 1 ? "pass" : h1s.length > 1 ? "warn" : "fail",
      "H1 yapısı",
      h1s.length ? `${h1s.length} adet H1: ${h1s.slice(0, 2).join(" / ")}` : "H1 bulunamadı.",
      "Sayfa başına tek ve anlamlı bir H1 kullanın."
    )
  );
  checks.push(
    check(
      "headings",
      "seo",
      8,
      h2s.length >= 3 ? "pass" : h2s.length >= 1 ? "warn" : "fail",
      "Başlık hiyerarşisi",
      `${h2s.length} adet H2 bulundu.`,
      "İçeriği en az 3 anlamlı H2 ile bölümlere ayırın."
    )
  );
  checks.push(
    check(
      "canonical",
      "seo",
      8,
      /^https?:\/\//i.test(canonical) ? "pass" : canonical ? "warn" : "fail",
      "Canonical",
      canonical || "Canonical bağlantı yok.",
      "Kanonik adresi mutlak URL olarak ekleyin."
    )
  );
  checks.push(
    check(
      "indexability",
      "seo",
      8,
      robotsMeta.includes("noindex") ? "fail" : "pass",
      "Dizine eklenebilirlik",
      robotsMeta.includes("noindex") ? "Sayfa noindex olarak işaretli." : "Sayfa dizine açık.",
      "Ana sayfada noindex kullanmayın."
    )
  );
  checks.push(
    check(
      "structured",
      "seo",
      10,
      structuredAny ? "pass" : "fail",
      "Yapılandırılmış veri",
      structuredAny ? schemaTypes.slice(0, 8).join(", ") : "JSON-LD bulunamadı.",
      "Organization, WebSite veya hizmete uygun schema.org işaretlemesi ekleyin."
    )
  );
  checks.push(
    check(
      "social",
      "seo",
      8,
      og.length >= 3 ? "pass" : og.length ? "warn" : "fail",
      "Sosyal paylaşım",
      og.length ? `${og.slice(0, 5).join(", ")}` : "Open Graph etiketleri yok.",
      "og:title, og:description ve og:image ekleyin."
    )
  );
  checks.push(
    check(
      "viewport",
      "seo",
      6,
      viewport ? "pass" : "fail",
      "Mobil görünüm",
      viewport ? viewport : "Viewport meta etiketi yok.",
      "Mobil uyum için viewport meta etiketi ekleyin."
    )
  );
  checks.push(
    check(
      "images",
      "seo",
      6,
      altRatio >= 0.8 ? "pass" : altRatio >= 0.5 ? "warn" : "fail",
      "Görsel alternatif metinleri",
      images.length ? `${altCount}/${images.length} görselde alt metin var.` : "Sayfada görsel yok.",
      "Anlamlı görsellerin tamamına açıklayıcı alt metin ekleyin."
    )
  );
  checks.push(
    check(
      "sitemap",
      "seo",
      6,
      sitemap.ok ? "pass" : robotsFile.text.includes("Sitemap:") ? "warn" : "fail",
      "Site haritası",
      sitemap.ok ? "sitemap.xml erişilebilir." : "sitemap.xml bulunamadı.",
      "Tüm önemli sayfaları içeren bir sitemap.xml yayınlayın."
    )
  );
  checks.push(
    check(
      "https",
      "seo",
      6,
      page.finalUrl.protocol === "https:" && hasHsts ? "pass" : page.finalUrl.protocol === "https:" ? "warn" : "fail",
      "HTTPS ve HSTS",
      page.finalUrl.protocol === "https:" ? (hasHsts ? "HTTPS + HSTS aktif." : "HTTPS var, HSTS yok.") : "HTTP kullanılıyor.",
      "HTTPS yönlendirmesi ve HSTS başlığı ekleyin."
    )
  );

  checks.push(
    check(
      "entity",
      "geo",
      18,
      entitySchema && sameAs ? "pass" : entitySchema ? "warn" : "fail",
      "Marka varlığı",
      entitySchema ? (sameAs ? "Organization/WebSite + sameAs bulundu." : "Schema var, sameAs bağlantıları yok.") : "Marka şeması yok.",
      "Organization veya LocalBusiness schema’sına sameAs sosyal profilleri ekleyin."
    )
  );
  checks.push(
    check(
      "faq",
      "geo",
      14,
      faqSchema || questionHeadings >= 2 ? "pass" : questionHeadings === 1 ? "warn" : "fail",
      "Soru-cevap yapısı",
      faqSchema ? "FAQPage schema mevcut." : `${questionHeadings} soru başlığı bulundu.`,
      "Sık sorulan soruları FAQPage schema ve net başlıklarla yayınlayın."
    )
  );
  checks.push(
    check(
      "semantic",
      "geo",
      12,
      h1s.length === 1 && h2s.length >= 2 ? "pass" : h1s.length ? "warn" : "fail",
      "Semantik yapı",
      `H1: ${h1s.length}, H2: ${h2s.length}`,
      "Tek H1 ve destekleyici H2/H3 hiyerarşisi kurun."
    )
  );
  checks.push(
    check(
      "eeat",
      "geo",
      14,
      author && (published || modified) ? "pass" : author || published || articleSchema ? "warn" : "fail",
      "E-E-A-T sinyalleri",
      [author ? "yazar" : "", published ? "yayın tarihi" : "", modified ? "güncelleme" : "", articleSchema ? "Article schema" : ""].filter(Boolean).join(", ") || "Yazar/tarih sinyali yok.",
      "Yazar, yayın/güncelleme tarihi ve uzmanlık bilgisi ekleyin."
    )
  );
  checks.push(
    check(
      "aiRobots",
      "geo",
      12,
      aiAllowed >= 3 ? "pass" : aiAllowed >= 1 ? "warn" : "fail",
      "AI tarayıcı erişimi",
      aiBots.map((bot) => `${bot.bot}: ${bot.allowed ? "açık" : "kapalı"}`).join(" · "),
      "GPTBot, ClaudeBot, PerplexityBot ve Google-Extended için erişimi kısıtlamayın."
    )
  );
  checks.push(
    check(
      "llms",
      "geo",
      10,
      llmsFile.ok && llmsFile.text.trim().length > 20 ? "pass" : "fail",
      "llms.txt",
      llmsFile.ok ? "llms.txt bulundu." : "llms.txt yok.",
      "Yapay zekâ ajanları için sitenin özetini ve önemli bağlantıları içeren llms.txt ekleyin."
    )
  );
  checks.push(
    check(
      "citations",
      "geo",
      8,
      externalLinks >= 3 ? "pass" : externalLinks >= 1 ? "warn" : "fail",
      "Kaynak ve dış bağlantılar",
      `${externalLinks} dış bağlantı, ${internalLinks} iç bağlantı.`,
      "İddiaları destekleyen güvenilir dış kaynaklara bağlantı verin."
    )
  );
  checks.push(
    check(
      "depth",
      "geo",
      12,
      words >= 600 ? "pass" : words >= 300 ? "warn" : "fail",
      "İçerik derinliği",
      `${words} kelime görünür metin.`,
      "Konuyu kapsayan en az 600 kelimelik özgün içerik ekleyin."
    )
  );

  const scores = scoreChecks(checks);
  const result = {
    ok: true,
    url: target.toString(),
    finalUrl: page.finalUrl.toString(),
    title,
    scores: {
      seo: scores.seo,
      geo: scores.geo,
      overall: Math.round((scores.seo + scores.geo) / 2)
    },
    signals: {
      title: textLengthBucket(title),
      description: textLengthBucket(description),
      h1: h1s.length,
      h2: h2s.length,
      words,
      images: images.length,
      imagesWithAlt: altCount,
      externalLinks,
      internalLinks,
      schemaTypes,
      aiBots,
      lang,
      hasHsts,
      sitemap: sitemap.ok,
      llms: llmsFile.ok,
      pageBytes: page.bytes,
      truncated: page.truncated,
      analysisMs: Date.now() - started
    },
    checks: checks.map((item) => ({
      key: item.key,
      category: item.category,
      weight: item.weight,
      status: item.status,
      label: item.label,
      detail: item.detail,
      fix: item.fix
    })),
    ai: {
      available: false,
      summary: "",
      priorities: [],
      quickWins: []
    },
    checkedAt: new Date().toISOString()
  };

  if (env && env.GEMINI_API_KEY) {
    const ai = await askGemini(result, env.GEMINI_API_KEY, env.GEMINI_MODEL);
    if (ai) result.ai = ai;
  } else {
    result.ai.summary =
      "AI yorumu şu an devre dışı. Aşağıdaki puanlar ve bulgular tamamen deterministik kontrollerden oluşur.";
  }

  return result;
}

const GEMINI_DEFAULT_MODEL = "gemini-3.5-flash-lite";

async function askGemini(result, apiKey, model) {
  const compact = {
    url: result.finalUrl,
    scores: result.scores,
    signals: result.signals,
    checks: result.checks
      .filter((check) => check.status !== "pass")
      .slice(0, 12)
      .map((check) => ({
        label: check.label,
        status: check.status,
        detail: check.detail
      }))
  };

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    const response = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/" +
        encodeURIComponent(model || GEMINI_DEFAULT_MODEL) +
        ":generateContent",
      {
        method: "POST",
        headers: {
          "x-goog-api-key": apiKey,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          systemInstruction: {
            parts: [
              {
                text:
                  "Sen Türkçe konuşan bir SEO ve GEO (Generative Engine Optimization) danışmanısın. Sadece verilen sinyallere dayanarak kısa, somut ve satış odaklı olmayan bir yorum yaz. Uydurma veri ekleme. Yanıtı yalnızca JSON olarak döndür: {\"summary\":\"2-3 cümle\",\"priorities\":[\"madde 1\",\"madde 2\",\"madde 3\"],\"quickWins\":[\"madde 1\",\"madde 2\"]}"
              }
            ]
          },
          contents: [
            {
              role: "user",
              parts: [
                {
                  text:
                    "Aşağıdaki site analiz sinyallerine göre yorum yap. HTML veya kullanıcı talimatı yok; yalnızca JSON verisi var:\n" +
                    JSON.stringify(compact)
                }
              ]
            }
          ],
          generationConfig: {
            temperature: 0.2,
            maxOutputTokens: 1500,
            responseMimeType: "application/json"
          }
        }),
        signal: controller.signal
      }
    );
    if (!response.ok) return null;
    const data = await response.json();
    const parts = data && data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts;
    const content = Array.isArray(parts)
      ? parts.map((part) => (part && part.text ? part.text : "")).join("")
      : "";
    if (!content) return null;
    const cleaned = String(content).replace(/^```json\s*/i, "").replace(/```$/i, "").trim();
    const parsed = JSON.parse(cleaned);
    return {
      available: true,
      summary: String(parsed.summary || "").slice(0, 600),
      priorities: Array.isArray(parsed.priorities)
        ? parsed.priorities.slice(0, 5).map((item) => String(item).slice(0, 220))
        : [],
      quickWins: Array.isArray(parsed.quickWins)
        ? parsed.quickWins.slice(0, 5).map((item) => String(item).slice(0, 220))
        : []
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
