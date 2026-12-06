import { checkDomain } from "../../lib/natro.js";

const headers = {
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "no-store"
};

export async function onRequestGet(context) {
  const domain = new URL(context.request.url).searchParams.get("domain") || "";
  try {
    const data = await checkDomain(domain);
    return new Response(JSON.stringify(data), { status: 200, headers });
  } catch {
    return new Response(
      JSON.stringify({ ok: false, error: "Natro kontrolü şu an yapılamadı." }),
      { status: 200, headers }
    );
  }
}
