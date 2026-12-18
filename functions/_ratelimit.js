// Per-network request limits for the API, counted in D1 in fixed 10-minute windows.
// The key is the same daily keyed hash of the IP used for owner links (never the IP itself), and old windows are
// deleted, so nothing is kept for more than about 20 minutes. If the count can't be read, the request is allowed:
// a database hiccup must never lock people out.
import { ipHash } from "./_lib.js";

const WINDOW_MS = 10 * 60 * 1000;
// [group, test, requests per 10 minutes from one network]. Normal use stays far below these.
const RULES = [
  ["auth", p => p === "/api/auth/login" || p === "/api/auth/callback", 30],
  ["account", p => p === "/api/account", 20],
  ["billing", p => /^\/api\/billing\/(checkout|portal|claim)$/.test(p), 40],
  ["links", p => p.startsWith("/api/statements"), 300],
  ["data", p => p === "/api/data" || p === "/api/me", 900],
];
export const ruleFor = path => RULES.find(([, test]) => test(path)) || null;

let tableReady = false;
async function ensureTable(db) {
  if (tableReady) return;
  await db.prepare("CREATE TABLE IF NOT EXISTS rate_hits (bucket TEXT NOT NULL, win INTEGER NOT NULL, n INTEGER NOT NULL, PRIMARY KEY (bucket, win))").run();
  tableReady = true;
}
const isLocal = request => ["localhost", "127.0.0.1"].includes(new URL(request.url).hostname);

// Returns a 429 Response when this network is over the limit for the route, otherwise null.
export async function rateLimit(request, env, now = Date.now()) {
  const path = new URL(request.url).pathname, rule = ruleFor(path);
  if (!rule || !env.DB) return null;
  const [group, , base] = rule;
  // RATE_LIMIT_SCALE lets local tests (many requests from one machine) raise the limits; ignored in production.
  const scale = isLocal(request) && Number(env.RATE_LIMIT_SCALE) > 0 ? Number(env.RATE_LIMIT_SCALE) : 1;
  const limit = base * scale, win = Math.floor(now / WINDOW_MS);
  let n;
  try {
    await ensureTable(env.DB);
    const bucket = group + "|" + (await ipHash(request, env));
    const row = await env.DB.prepare("INSERT INTO rate_hits (bucket, win, n) VALUES (?, ?, 1) ON CONFLICT (bucket, win) DO UPDATE SET n = n + 1 RETURNING n").bind(bucket, win).first();
    n = row && row.n;
    if (Math.random() < 0.02) await env.DB.prepare("DELETE FROM rate_hits WHERE win < ?").bind(win - 1).run();
  } catch { return null; }
  if (!(n > limit)) return null;
  const retryAfter = Math.ceil(((win + 1) * WINDOW_MS - now) / 1000);
  const message = "Too many requests from your network. Please wait a few minutes and try again.";
  const headers = { "cache-control": "no-store", "retry-after": String(retryAfter), "x-robots-tag": "noindex" };
  // Sign-in is a page the browser opens, so it gets a readable page rather than JSON.
  if (group === "auth") return new Response(`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Please wait · Mint Statements</title><link rel="stylesheet" href="/fonts/fonts.css"><link rel="stylesheet" href="/css/app.css"><main class="nf"><a class="logo" href="/"><i></i>Mint Statements</a><h1>Please wait a few minutes</h1><p>${message}</p><div class="nf-actions"><a class="btn btn-mint" href="/login"><span>Try again</span></a></div></main>`,
    { status: 429, headers: { ...headers, "content-type": "text/html; charset=utf-8" } });
  return new Response(JSON.stringify({ error: message, rateLimited: true }), { status: 429, headers: { ...headers, "content-type": "application/json; charset=utf-8" } });
}
