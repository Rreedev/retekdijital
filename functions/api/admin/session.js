import { isAdmin, json } from "../../../lib/http.js";

export async function onRequestGet({ request, env }) {
  return json({ ok: true, authenticated: await isAdmin(request, env) });
}
