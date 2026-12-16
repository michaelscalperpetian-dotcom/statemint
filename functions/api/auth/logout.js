import { json, bad } from "../../_lib.js";
import { cookies, SESSION_COOKIE, sha256hex, clearSessionCookie } from "../../_auth.js";
// Signs out: deletes this browser's session and clears the cookie. Only our own pages may sign someone out.
export async function onRequestPost({ request, env }) {
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin) return bad("Cross-site request blocked.", 403);
  const token = cookies(request)[SESSION_COOKIE];
  if (token) await env.DB.prepare("DELETE FROM sessions WHERE token_hash = ?").bind(await sha256hex(token)).run();
  return new Response(JSON.stringify({ ok: true }), { headers: { "content-type": "application/json", "cache-control": "no-store", "set-cookie": clearSessionCookie() } });
}
