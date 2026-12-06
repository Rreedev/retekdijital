import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { checkDomain, suggestDomains } from "./lib/natro.js";

const root = process.cwd();
const port = Number(process.env.PORT || 4173);

const types = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".woff": "font/woff"
};

const server = http.createServer(async (req, res) => {
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(req.url, "http://localhost").pathname);
  } catch {
    res.writeHead(400, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Geçersiz istek");
    return;
  }

  if (pathname === "/api/domain-suggest") {
    const query = new URL(req.url, "http://localhost").searchParams;
    const name = query.get("name") || "";
    try {
      const data = await suggestDomains(name);
      res.writeHead(200, {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store"
      });
      res.end(JSON.stringify(data));
    } catch {
      res.writeHead(200, {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store"
      });
      res.end(JSON.stringify({ ok: false, error: "Alan adı önerileri şu an alınamadı." }));
    }
    return;
  }

  if (pathname === "/api/domain-check") {
    const query = new URL(req.url, "http://localhost").searchParams;
    const domain = query.get("domain") || "";
    try {
      const data = await checkDomain(domain);
      res.writeHead(200, {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store"
      });
      res.end(JSON.stringify(data));
    } catch {
      res.writeHead(200, {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store"
      });
      res.end(JSON.stringify({ ok: false, error: "Natro kontrolü şu an yapılamadı." }));
    }
    return;
  }

  let file = path.resolve(root, "." + pathname);
  if (pathname.endsWith("/")) file = path.join(file, "index.html");
  if (!path.extname(file) && fs.existsSync(file + ".html")) file += ".html";

  if (!file.startsWith(root + path.sep) && file !== root) {
    res.writeHead(403, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Yasak");
    return;
  }

  fs.readFile(file, (error, data) => {
    if (error) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Sayfa bulunamadı");
      return;
    }
    res.writeHead(200, {
      "Content-Type": types[path.extname(file).toLowerCase()] || "application/octet-stream",
      "Cache-Control": "no-store"
    });
    res.end(data);
  });
});

server.listen(port, () => {
  console.log(`Retek hazır: http://localhost:${port}`);
});
