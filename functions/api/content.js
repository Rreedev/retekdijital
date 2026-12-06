import { getContent } from "../../lib/content.js";
import { json } from "../../lib/http.js";

export async function onRequestGet({ env }) {
  const content = await getContent(env);
  return json(
    { ok: true, content },
    200,
    { "Cache-Control": "public, max-age=60, stale-while-revalidate=300" }
  );
}
