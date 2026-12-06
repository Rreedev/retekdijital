import { suggestDomains } from "../../lib/natro.js";

const headers = {
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "no-store"
};

export async function onRequestGet(context) {
  const name = new URL(context.request.url).searchParams.get("name") || "";
  try {
    const data = await suggestDomains(name);
    return new Response(JSON.stringify(data), { status: data.ok ? 200 : 400, headers });
  } catch {
    return new Response(
      JSON.stringify({ ok: false, error: "Alan adı önerileri şu an alınamadı." }),
      { status: 200, headers }
    );
  }
}
