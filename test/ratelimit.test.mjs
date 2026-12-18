// Rate-limit checks. They need a local server running with the real (unscaled) limits and its own database:
//   npx wrangler pages dev public --port 8791 --inspector-port 9331 --binding RATE_LIMIT_SCALE=1 --persist-to <empty dir>
//   BASE=http://localhost:8791 node test/ratelimit.test.mjs
import assert from "node:assert/strict";
import { ruleFor } from "../functions/_ratelimit.js";
const BASE = process.env.BASE || "http://localhost:8791";
let n = 0; const ok = async (name, fn) => { await fn(); n++; console.log("ok -", name); };
const hit = (path, method = "GET") => fetch(BASE + path, { method, redirect: "manual", headers: { connection: "close" } });

await ok("routes map to the right limits; the Stripe webhook and static pages are never limited", async () => {
  assert.deepEqual(ruleFor("/api/auth/login").slice(0, 1).concat(ruleFor("/api/auth/login")[2]), ["auth", 30]);
  assert.equal(ruleFor("/api/account")[2], 20);
  assert.equal(ruleFor("/api/billing/checkout")[2], 40);
  assert.equal(ruleFor("/api/statements/abc123def456")[2], 300);
  assert.equal(ruleFor("/api/data")[2], 900);
  for (const p of ["/api/billing/webhook", "/api/billing/config", "/api/auth/status", "/api/auth/logout", "/", "/app"]) assert.equal(ruleFor(p), null, p);
});
await ok("sign-in: 30 starts in 10 minutes from one network, then a readable 'please wait' page with Retry-After", async () => {
  for (let i = 0; i < 30; i++) assert.equal((await hit("/api/auth/login")).status, 302, "attempt " + (i + 1));
  const r = await hit("/api/auth/login"); assert.equal(r.status, 429);
  assert.match(r.headers.get("content-type"), /text\/html/); assert.ok(Number(r.headers.get("retry-after")) > 0);
  assert.match(await r.text(), /Please wait a few minutes/);
});
await ok("account deletion: 20 tries, then JSON 429; other groups keep their own count", async () => {
  for (let i = 0; i < 20; i++) assert.equal((await hit("/api/account", "DELETE")).status, 401);
  const r = await hit("/api/account", "DELETE"); assert.equal(r.status, 429); assert.equal((await r.json()).rateLimited, true);
  assert.equal((await hit("/api/me")).status, 401); // the data group is unaffected
});
await ok("the Stripe webhook is never limited", async () => {
  for (let i = 0; i < 5; i++) assert.equal((await hit("/api/billing/webhook", "POST")).status, 400); // 400 = unsigned, not 429
});
console.log(`\n${n} rate-limit checks passed against ${BASE}`);
