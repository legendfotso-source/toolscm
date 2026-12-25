/**
 * The attacks from the security review of 24 December 2026, replayed.
 *
 *   NEXT_PUBLIC_SUPABASE_URL=http://localhost:3599 NEXT_PUBLIC_SUPABASE_ANON_KEY=sb_publishable_test npm run build
 *   node tests/run-security-tests.mjs
 *
 * Supabase is played by a small server below: it issues the same tokens
 * (`aal`, `amr`) and speaks the same few routes, so the real client library
 * and the real pages run unchanged.
 */
import { spawn } from "node:child_process";
import { createHmac, randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import { createServer } from "node:http";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const PORT = 3598, SUPA = 3599, URL_ = `http://localhost:${PORT}`, SHOTS = process.env.CAPTURES ?? "/tmp/audit/toolscm-captures";
mkdirSync(SHOTS, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* ── A stand-in for Supabase ─────────────────────────────────────────── */
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const sign = (v) => createHmac("sha256", "supa").update(v).digest("base64url");
const people = {
  owner: { id: randomUUID(), email: "legendfotso@gmail.com", factors: [] },
  client: { id: randomUUID(), email: "client@example.test", factors: [] },
};
const token = (u, aal, amr) => { const v = `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ sub: u.id, email: u.email, role: "authenticated", aal, amr, exp: Math.floor(Date.now() / 1000) + 3600, session_id: "s1" })}`; return `${v}.${sign(v)}`; };
const user = (u) => ({ id: u.id, aud: "authenticated", role: "authenticated", email: u.email, email_confirmed_at: new Date().toISOString(), app_metadata: { provider: "email" }, user_metadata: {}, created_at: new Date().toISOString(), factors: u.factors });
const session = (u, aal, amr) => ({ access_token: token(u, aal, amr), token_type: "bearer", expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, refresh_token: "r", user: user(u) });
const B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567", SECRET = "JBSWY3DPEHPK3PXP";
const unbase32 = (t) => { let b = 0, v = 0; const o = []; for (const c of t) { v = (v << 5) | B32.indexOf(c); b += 5; if (b >= 8) { o.push((v >>> (b - 8)) & 255); b -= 8; } } return Buffer.from(o); };
const totp = (step = 0) => { const c = Buffer.alloc(8); c.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30000) + step)); const h = createHmac("sha1", unbase32(SECRET)).update(c).digest(), o = h[h.length - 1] & 15; return String((h.readUInt32BE(o) & 0x7fffffff) % 1e6).padStart(6, "0"); };
const usage = new Map(), hits = [], settings = [];
const supabase = createServer(async (req, res) => {
  let body = ""; for await (const c of req) body += c;
  const json = body ? JSON.parse(body) : {}, u = new URL(req.url, "http://x"), p = u.pathname;
  res.setHeader("access-control-allow-origin", req.headers.origin ?? "*"); res.setHeader("access-control-allow-headers", req.headers["access-control-request-headers"] ?? "*"); res.setHeader("access-control-allow-methods", "*");
  if (req.method === "OPTIONS") return res.end();
  const send = (o, s = 200) => { res.statusCode = s; res.setHeader("content-type", "application/json"); res.end(JSON.stringify(o)); };
  const [h, pl, s] = (req.headers.authorization ?? "").replace("Bearer ", "").split(".");
  const claims = pl && sign(`${h}.${pl}`) === s ? JSON.parse(Buffer.from(pl, "base64url")) : null;
  const me = claims && Object.values(people).find((x) => x.id === claims.sub);
  if (p === "/auth/v1/user") return me ? send(user(me)) : send({ code: 401, msg: "invalid" }, 401);
  if (p === "/auth/v1/factors" && req.method === "POST") { const f = { id: randomUUID(), factor_type: "totp", status: "unverified", friendly_name: json.friendly_name, created_at: "", updated_at: "" }; me.factors.push(f); return send({ id: f.id, type: "totp", friendly_name: f.friendly_name, totp: { qr_code: "<svg xmlns='http://www.w3.org/2000/svg' width='10' height='10'><rect width='10' height='10'/></svg>", secret: SECRET, uri: "otpauth://x" } }); }
  const f = /^\/auth\/v1\/factors\/([^/]+)(\/(\w+))?$/.exec(p);
  if (f && me) {
    const k = me.factors.find((x) => x.id === f[1]);
    if (req.method === "DELETE") { me.factors = me.factors.filter((x) => x !== k); return send({ id: f[1] }); }
    if (f[3] === "challenge") return send({ id: randomUUID(), type: "totp", expires_at: Math.floor(Date.now() / 1000) + 300 });
    if (f[3] === "verify") { if (![totp(), totp(-1)].includes(json.code)) return send({ code: 422, error_code: "mfa_verification_failed", msg: "Invalid TOTP code entered" }, 422); k.status = "verified"; return send(session(me, "aal2", [{ method: "password", timestamp: Math.floor(Date.now() / 1000) }, { method: "totp", timestamp: Math.floor(Date.now() / 1000) }])); }
  }
  if (p === "/rest/v1/rpc/consume_operation") { const key = `${json.p_subject_type}|${json.p_subject}`, used = usage.get(key) ?? 0, allowed = used < json.p_limit; if (allowed) usage.set(key, used + 1); return send([{ allowed, used: allowed ? used + 1 : used, remaining: Math.max(json.p_limit - used - 1, 0) }]); }
  if (p === "/rest/v1/rpc/peek_usage") return send(usage.get(`${json.p_subject_type}|${json.p_subject}`) ?? 0);
  if (p === "/rest/v1/admin_settings") { if (req.method === "GET") return send([{ key: "limits_enabled", value: true }, { key: "free_daily_limit", value: 3 }, { key: "network_daily_limit", value: 100000 }]); settings.push(...[json].flat()); return send([], 201); }
  if (p === "/rest/v1/rate_hits") { if (req.method === "POST") { hits.push(...[json].flat()); return send([], 201); } if (req.method === "HEAD") { const n = hits.filter((x) => `eq.${x.bucket}` === u.searchParams.get("bucket") && `eq.${x.key}` === u.searchParams.get("key")).length; res.setHeader("content-range", `0-0/${n}`); res.setHeader("access-control-expose-headers", "content-range"); return res.end(); } }
  return send(u.pathname.startsWith("/rest/v1/rpc") ? null : []);
});
await new Promise((r) => supabase.listen(SUPA, r));

const server = spawn("node", ["node_modules/next/dist/bin/next", "start", "-p", String(PORT)], { env: { ...process.env, NEXT_PUBLIC_SUPABASE_URL: `http://localhost:${SUPA}`, NEXT_PUBLIC_SUPABASE_ANON_KEY: "sb_publishable_test", SUPABASE_SERVICE_ROLE_KEY: "service-test", OWNER_EMAILS: "legendfotso@gmail.com", USAGE_HASH_SALT: "sel-de-test", RENDER: "true", PORT: String(PORT) }, stdio: ["ignore", "ignore", "pipe"] });
server.stderr.on("data", (d) => { if (process.env.VERBOSE) process.stderr.write(d); });
for (let i = 0; i < 60; i++) { try { await fetch(`${URL_}/robots.txt`); break; } catch { await sleep(300); } }

const nav = await chromium.launch();
let n = 0;
const end = async (c) => { let i = 0; if (c) for (const x of nav.contexts()) for (const p of x.pages()) await p.screenshot({ path: `${SHOTS}/fail-${i++}.png`, fullPage: true }).catch(() => {}); await nav.close(); server.kill(); supabase.close(); process.exit(c); };
const ok = async (cond, msg) => { if (!cond) { console.error(`✗ ${msg}`); await end(1); } n++; console.log(`✓ ${msg}`); };
process.on("uncaughtException", async (e) => { console.error("✗", e.stack.slice(0, 700)); await end(1); });
const debug = (p) => { if (process.env.VERBOSE) { p.on("console", (m) => console.log("[c]", m.text().slice(0, 300))); p.on("pageerror", (e) => console.log("[e]", e.message)); p.on("response", (r) => { if (r.url().includes(`:${SUPA}`)) console.log(r.status(), r.request().method(), r.url()); }); } return p; };
const visitor = async (who, aal = "aal1", amr = [{ method: "password", timestamp: Math.floor(Date.now() / 1000) }]) => {
  const ctx = await nav.newContext({ viewport: { width: 1200, height: 900 }, locale: "fr-FR", acceptDownloads: true });
  if (who) await ctx.addCookies([{ name: "sb-localhost-auth-token", value: `base64-${b64(session(who, aal, amr))}`, url: URL_ }]);
  const p = debug(await ctx.newPage()); p.setDefaultTimeout(15000); return p;
};

/* ── The daily allowance follows the account ─────────────────────────── */
const c = await visitor(people.client);
await c.goto(`${URL_}/`);
const operate = (deviceId) => c.evaluate(async (d) => { const r = await fetch("/api/usage", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ deviceId: d, tool: "merge-pdf" }) }); return r.status; }, deviceId);
const statuses = []; for (let i = 0; i < 20; i++) statuses.push(await operate(randomUUID()));
if (!statuses.includes(200)) console.log(statuses);
await ok(statuses.filter((s) => s === 200).length === 3, `a new device identifier for every operation: ${statuses.filter((s) => s === 200).length} served out of 20 (20 before)`);
await ok((await fetch(`${URL_}/api/usage`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ deviceId: randomUUID(), tool: "merge-pdf" }) })).status === 401, "signed out: nothing is authorised");

/* ── The administrator's phone ───────────────────────────────────────── */
const thief = await visitor(people.owner);
const ask = (p, path, init) => p.evaluate(async ([u, i]) => (await fetch(u, i)).status, [path, init]);
await thief.goto(`${URL_}/admin`);
await thief.getByRole("heading", { name: "Reliez votre téléphone" }).waitFor();
await ok(!(await thief.content()).includes("Membres"), "the owner's email account alone no longer opens /admin");
const save = { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ limits_enabled: false }) };
await ok((await ask(thief, "/api/admin/settings", save)) === 404 && settings.length === 0 && (await ask(thief, "/api/admin/users")) === 404 && (await ask(thief, "/api/admin/claims")) === 404, "…nor any admin route behind it");
const owner = await visitor(people.owner);
await owner.goto(`${URL_}/admin`);
await owner.getByText("Scanner un code QR").waitFor();
await owner.screenshot({ path: `${SHOTS}/01-second-factor.png`, fullPage: true });
await owner.fill('input[aria-label="Code à 6 chiffres"]', totp() === "000000" ? "111111" : "000000");
await owner.getByRole("button", { name: "Entrer" }).click();
await owner.getByText("Code incorrect ou expiré").waitFor();
await owner.fill('input[aria-label="Code à 6 chiffres"]', totp());
await owner.getByRole("button", { name: "Entrer" }).click();
await owner.getByRole("heading", { name: "Administration" }).first().waitFor();
await ok((await ask(owner, "/api/admin/settings", save)) === 200, "with the code from his phone, the owner is in");
await owner.screenshot({ path: `${SHOTS}/02-admin.png` });
await thief.goto(`${URL_}/admin`);
await thief.getByRole("heading", { name: "Code de votre téléphone" }).waitFor();
await ok(true, "once a phone is linked, another session is asked for its code and cannot link a second one");
const old = await visitor(people.owner, "aal2", [{ method: "totp", timestamp: Math.floor(Date.now() / 1000) - 13 * 3600 }]);
await old.goto(`${URL_}/admin`);
await old.getByRole("heading", { name: "Code de votre téléphone" }).waitFor();
await ok((await ask(old, "/api/admin/users")) === 404, "a code more than twelve hours old no longer counts");
const forged = session(people.owner, "aal2", [{ method: "totp", timestamp: Math.floor(Date.now() / 1000) }]); forged.access_token = `${forged.access_token.split(".").slice(0, 2).join(".")}.fausse`;
const liar = await visitor(null); await liar.context().addCookies([{ name: "sb-localhost-auth-token", value: `base64-${b64(forged)}`, url: URL_ }]);
await ok((await (await liar.goto(`${URL_}/admin`)).status()) === 404, "a token written by hand is a stranger");

/* ── An invented address for every request ───────────────────────────── */
let served = 0;
for (let i = 0; i < 80; i++) { const r = await fetch(`${URL_}/api/contact`, { method: "POST", headers: { "content-type": "application/json", "x-forwarded-for": `41.202.${i}.9, 10.0.0.1`, "cf-connecting-ip": "102.244.1.1", "user-agent": `robot ${i}` }, body: JSON.stringify({ name: "R", email: "r@example.com", subject: "s", message: `message numéro ${i} du robot` }) }); if (r.status !== 429) served++; }
await ok(served === 60, `contact form: 80 messages, 80 invented addresses, ${served} accepted then nothing`);

/* ── Headers, and the tools under them ───────────────────────────────── */
const h = (await fetch(`${URL_}/`)).headers;
await ok(["content-security-policy", "x-frame-options", "x-content-type-options", "referrer-policy", "strict-transport-security", "permissions-policy"].every((k) => h.get(k)), "the six protection headers are there");
usage.clear();
const refused = []; const t = await visitor(people.client);
t.on("console", (m) => { if (/Content Security Policy/i.test(m.text())) refused.push(m.text().slice(0, 260)); });
for (const u of ["/", "/pricing", "/signin", "/signup", "/account", "/blog", "/contact", "/outils"]) { await t.goto(`${URL_}${u}`); await t.waitForTimeout(400); }
// A real PDF and a real picture, through the tools that use workers and WebAssembly.
const maker = await nav.newPage(); await maker.setContent("<h1>Bonjour</h1>"); const pdf = await maker.pdf(); const png = await maker.screenshot();
const run = async (tool, files) => {
  usage.clear();
  await t.goto(`${URL_}/tool/${tool}`); await t.waitForTimeout(3000); // React must be awake before a file is dropped
  await t.locator('input[type="file"]').first().setInputFiles(files);
  await t.waitForTimeout(1200);
  const go = t.locator("main button:not([disabled])").filter({ hasText: /Compresser|Fusionner|Convertir|Supprimer|Créer|Lancer|Traiter/ }).last();
  if (await go.count()) await go.click();
  const got = await t.getByRole("button", { name: /Télécharger/ }).or(t.getByRole("link", { name: /Télécharger/ })).first().waitFor({ timeout: 25000 }).then(() => true).catch(() => false);
  if (!got) await t.screenshot({ path: `${SHOTS}/tool-${tool}.png`, fullPage: true });
  return got;
};
const file = (name, mimeType, buffer) => ({ name, mimeType, buffer });
await ok(await run("merge-pdf", [file("a.pdf", "application/pdf", pdf), file("b.pdf", "application/pdf", pdf)]), "merging PDFs still works");
await ok(await run("compress-image", [file("a.png", "image/png", png)]), "compressing a picture (in-page worker) still works");
await ok(await run("pdf-to-jpg", [file("a.pdf", "application/pdf", pdf)]), "PDF to pictures (pdf.js worker) still works");
await ok(refused.length === 0, `no page or tool is hindered by the policy ${[...new Set(refused)].join("\n")}`);

console.log(`\n${n} checks passed.`);
await end(0);
