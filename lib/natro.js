/* Shared Natro domain lookup used by the local Node server and by the
   Cloudflare Pages Function. No Node-only APIs: it runs in workers too. */
import { FALLBACK_PRICES } from "./domain-prices.js";

const NATRO_PAGE = "https://www.natro.com/domain-sorgulama";
const NATRO_LOOKUP = "https://www.natro.com/domainnames/queryservicesap.asp?t0=1&t=";
const NATRO_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36";

const PRICE_TTL = 6 * 60 * 60 * 1000;
const DOMAIN_TTL = 10 * 60 * 1000;

let priceCache = { at: 0, map: { ...FALLBACK_PRICES }, rate: 50.9 };
const domainCache = new Map();

function withTimeout(ms) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  return {
    signal: controller.signal,
    clear: () => clearTimeout(timer)
  };
}

function parseNatroTry(value) {
  if (value == null) return null;
  const normalized = String(value).trim().replace(/\./g, "").replace(",", ".");
  const number = Number(normalized);
  return Number.isFinite(number) ? number : null;
}

function parseNatroUsd(value) {
  if (value == null) return null;
  const normalized = String(value).trim().replace(",", ".");
  const number = Number(normalized);
  return Number.isFinite(number) ? number : null;
}

function normalizeDomain(value) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/^www\./, "")
    .split(/[/?#]/)[0]
    .replace(/\.$/, "");
}

function isValidDomain(domain) {
  return /^(?=.{1,253}$)(?!-)[a-z0-9-]{1,63}(?<!-)(\.(?!-)[a-z0-9-]{1,63}(?<!-))+$/.test(domain);
}

function extractTld(domain, prices) {
  const tlds = Object.keys(prices).sort((a, b) => b.length - a.length);
  for (const tld of tlds) {
    if (domain === tld || domain.endsWith("." + tld)) return tld;
  }
  return null;
}

function parsePricePage(html) {
  const map = { ...FALLBACK_PRICES };

  /* Pricing table column order is [list, new registration, renewal,
     transfer]. The second value is the current new-registration price. */
  const tableMap = {};
  for (const rowMatch of html.matchAll(/<tr\b[\s\S]*?<\/tr>/g)) {
    const row = rowMatch[0];
    if (!/pp-price-TRY/.test(row)) continue;
    const tldMatch = row.match(/>\s*\.([a-z0-9.-]{2,})\s*</i);
    if (!tldMatch) continue;
    const tld = tldMatch[1].toLowerCase();
    const tryPrices = [...row.matchAll(/data-price='([\d.,]+)'[^>]*pp-price-TRY/g)]
      .map((m) => parseNatroTry(m[1]))
      .filter((n) => n != null && n > 0);
    const usdPrices = [...row.matchAll(/data-price='([\d.,]+)'[^>]*pp-price-USD/g)]
      .map((m) => parseNatroUsd(m[1]))
      .filter((n) => n != null && n > 0);
    if (!tryPrices.length) continue;
    tableMap[tld] = {
      try: tryPrices.length > 1 ? tryPrices[1] : tryPrices[0],
      usd: usdPrices.length > 1 ? usdPrices[1] : usdPrices[0]
    };
  }
  Object.assign(map, tableMap);

  /* Homepage promo cards hold this month's campaign prices. */
  for (const match of html.matchAll(/<a\b[^>]*>/g)) {
    const tag = match[0];
    const href = tag.match(/href="\/domain-sorgulama\/([a-z-]+)-domain-kayit"/);
    const priceAttr = tag.match(/price="([\d.]+)"/);
    if (!href || !priceAttr) continue;

    const close = html.indexOf("</a>", match.index);
    if (close < 0) continue;
    const segment = html.slice(match.index, close);
    const tryPrices = [...segment.matchAll(/data-price='([\d.,]+)'[^>]*class='[^']*pp-price-TRY/g)]
      .map((m) => parseNatroTry(m[1]))
      .filter((n) => n != null);
    const usdPrices = [...segment.matchAll(/data-price='([\d.,]+)'[^>]*class='[^']*pp-price-USD/g)]
      .map((m) => parseNatroUsd(m[1]))
      .filter((n) => n != null && n > 0);

    if (!tryPrices.length) continue;
    const key = href[1].replace("-", ".");
    map[key] = {
      try: tryPrices[tryPrices.length - 1],
      usd: usdPrices.length ? usdPrices[usdPrices.length - 1] : parseNatroUsd(priceAttr[1])
    };
  }

  return map;
}

export async function getNatroPrices() {
  if (Date.now() - priceCache.at < PRICE_TTL) return priceCache.map;

  const timeout = withTimeout(8000);
  try {
    const response = await fetch(NATRO_PAGE, {
      headers: {
        "User-Agent": NATRO_UA,
        Accept: "text/html,application/xhtml+xml",
        "Accept-Language": "tr-TR,tr;q=0.9"
      },
      signal: timeout.signal
    });
    if (!response.ok) throw new Error("Natro price page HTTP " + response.status);
    const html = await response.text();
    const parityMatch = html.match(/parity\s*:\s*"([\d.,]+)"/i);
    const usdTry = parityMatch ? parseNatroNumber(parityMatch[1]) : 50.9;
    const map = parsePricePage(html);
    priceCache = { at: Date.now(), map, rate: usdTry || 50.9 };
    return map;
  } catch {
    priceCache = { at: Date.now(), map: { ...FALLBACK_PRICES }, rate: 50.9 };
    return priceCache.map;
  } finally {
    timeout.clear();
  }
}

async function getNatroAvailability(domain) {
  const timeout = withTimeout(8000);
  try {
    const body = new URLSearchParams({
      domainname: domain,
      format: "json",
      akilliArama: "1",
      alternatifUzanti: "1",
      satilikSorgula: "1",
      backOrderSorgula: "1",
      pageNumber: "0",
      rowCount: "7",
      queryID: ""
    });

    const response = await fetch(NATRO_LOOKUP + Math.random(), {
      method: "POST",
      headers: {
        "User-Agent": NATRO_UA,
        Accept: "application/json, text/javascript, */*; q=0.01",
        "Accept-Language": "tr-TR,tr;q=0.9",
        "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8",
        "X-Requested-With": "XMLHttpRequest",
        Referer: "https://www.natro.com/domain-sorgulama/sonuc"
      },
      body,
      signal: timeout.signal
    });

    if (!response.ok) throw new Error("Natro lookup HTTP " + response.status);
    const data = await response.json();
    const list = data?.serviceResponse?.api?.response?.resdata?.domain;
    if (!Array.isArray(list)) return null;

    const item =
      list.find((entry) => String(entry.displayDomainName || "").toLowerCase() === domain) ||
      list.find((entry) => entry.MasterDomain === "1");

    if (!item) return null;
    return {
      available: String(item.avail) === "1" ? true : String(item.avail) === "0" ? false : null,
      premium: Boolean(item.requiredActionTypeDescription || item.requiredActionType),
      name: item.displayDomainName || domain
    };
  } catch {
    return null;
  } finally {
    timeout.clear();
  }
}

const SUGGEST_TLDS = ["com", "com.tr", "tr", "net"];

export async function suggestDomains(rawName) {
  const name = String(rawName || "")
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/^www\./, "")
    .split(/[/?#.]/)[0];

  if (!/^[a-z0-9-]{2,63}$/.test(name) || name.startsWith("-") || name.endsWith("-")) {
    return { ok: false, error: "Öneri için geçerli bir isim yazın. Örnek: leosandjital" };
  }

  const suggestions = await Promise.all(
    SUGGEST_TLDS.map(async (tld) => {
      const domain = name + "." + tld;
      const data = await checkDomain(domain);
      return {
        domain,
        tld,
        available: data.ok ? data.available : null,
        sellPrice: data.ok ? data.sellPrice : null,
        classic: data.ok ? Boolean(data.classic) : false
      };
    })
  );

  return { ok: true, name, suggestions };
}

export async function checkDomain(rawDomain) {
  const domain = normalizeDomain(rawDomain);
  if (!domain || !isValidDomain(domain)) {
    return { ok: false, error: "Geçerli bir alan adı yazın. Örnek: firmaadi.com" };
  }

  const cached = domainCache.get(domain);
  if (cached && Date.now() - cached.at < DOMAIN_TTL) return cached.data;

  const [prices, availability] = await Promise.all([getNatroPrices(), getNatroAvailability(domain)]);
  const tld = extractTld(domain, prices);

  if (!tld) {
    return {
      ok: true,
      domain,
      tld: null,
      available: availability?.available ?? null,
      premium: availability?.premium ?? false,
      natro: null,
      sellPrice: null,
      message: "Bu uzantı için Natro fiyatı alınamadı; özel teklif için iletişime geçin."
    };
  }

  const price = prices[tld];

  if (!price || !Number.isFinite(price.try)) {
    return {
      ok: true,
      domain,
      tld,
      available: availability?.available ?? null,
      premium: availability?.premium ?? false,
      natro: null,
      sellPrice: null,
      message: "Bu uzantı için Natro fiyatı alınamadı; özel teklif için iletişime geçin."
    };
  }

  /* Natro's public .com promo is not available to this reseller account.
     The effective .com cost is $12, so price it at cost + 40%. */
  const isCom = tld === "com";
  const usdTry = priceCache.rate || 50.9;
  const costTry = isCom ? 12 * usdTry : price.try;
  const sellPrice = Math.ceil((costTry * 1.4) / 10) * 10;
  const classic = false;

  const data = {
    ok: true,
    domain,
    tld,
    available: availability?.available ?? null,
    premium: availability?.premium ?? false,
    natro: {
      try: Math.round(costTry * 100) / 100,
      usd: isCom ? 12 : price.usd,
      currency: "TRY",
      source: "natro.com"
    },
    sellPrice,
    marginPercent: 40,
    classic,
    checkedAt: new Date().toISOString()
  };

  domainCache.set(domain, { at: Date.now(), data });
  return data;
}
