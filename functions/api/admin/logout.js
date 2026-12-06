import { isSameOrigin, json } from "../../../lib/http.js";

export async function onRequestPost({ request }) {
  if (!isSameOrigin(request)) {
    return json({ ok: false, error: "Bu istek kabul edilmedi." }, 403);
  }
  const secure = new URL(request.url).protocol === "https:";
  const cookie = [
    "retek_admin=; Path=/",
    "HttpOnly",
    "SameSite=Strict",
    "Max-Age=0",
    secure ? "Secure" : ""
  ]
    .filter(Boolean)
    .join("; ");
  return json({ ok: true }, 200, { "Set-Cookie": cookie });
}
