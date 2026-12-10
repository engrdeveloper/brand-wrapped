import { NetlifyDB } from "@netlify/database-dev";
import { randomBytes } from "node:crypto";
import path from "node:path";
import { afterAll, beforeAll, expect, test } from "vitest";
import app, { purgeStale } from "../server/app";
import { aiCaps, aiUsage, composeRecap, liveCallAllowed } from "../server/ai";
import { encrypt, signRequestForTest } from "../server/crypto";
import { closeDb, poolQuery } from "../server/db";
import { computeDigest } from "../shared/digest";
import { generateDemo } from "../shared/demo";

let database: NetlifyDB;

beforeAll(async () => {
  process.env.AI_MODE = "mock";
  delete process.env.META_APP_ID;
  database = new NetlifyDB({ logger: () => undefined });
  process.env.NETLIFY_DB_URL = await database.start();
  await database.applyMigrations(path.resolve("netlify/database/migrations"));
});

afterAll(async () => {
  await closeDb();
  await database.stop();
});

async function call(pathname: string, init: RequestInit = {}) {
  const res = await app.request(`http://localhost${pathname}`, init);
  const type = res.headers.get("content-type") ?? "";
  const json = type.includes("json") ? await res.json() : null;
  return { status: res.status, json, res };
}

test("health reports mock AI and unconfigured Meta", async () => {
  const h = await call("/api/health");
  expect(h.json).toMatchObject({ ok: true, aiMode: "mock", metaConfigured: false });
});

test("demo list and full demo wrap", async () => {
  const list = await call("/api/demo");
  expect(list.json.brands.map((b: { id: string }) => b.id)).toEqual(["lumiere", "dewdrop", "ironclad"]);
  const w = await call("/api/demo/dewdrop");
  expect(w.status).toBe(200);
  expect(w.json.digest.brand.name).toBe("Dewdrop Skin");
  expect(w.json.recap.mode).toBe("mock");
  expect(w.json.recap.plan.stop.length).toBeGreaterThan(0);
  expect((await call("/api/demo/nope")).status).toBe(404);
});

test("demo card renders as PNG and SVG", async () => {
  const png = await call("/api/demo/lumiere/card.png");
  expect(png.res.headers.get("content-type")).toBe("image/png");
  const bytes = new Uint8Array(await png.res.arrayBuffer());
  expect([...bytes.slice(1, 4)].map((b) => String.fromCharCode(b)).join("")).toBe("PNG");
  const svg = await call("/api/demo/ironclad/card.svg?format=post");
  expect(svg.res.headers.get("content-type")).toContain("image/svg+xml");
  expect(await svg.res.text()).toContain("Ironclad Studio");
});

test("sharing a demo wrap creates a public snapshot", async () => {
  const created = await call("/api/share", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ demo: "lumiere" }) });
  expect(created.status).toBe(201);
  const slug = created.json.slug as string;
  const got = await call(`/api/share/${slug}`);
  expect(got.json.snapshot.brandName).toBe("Café Lumière");
  expect(got.json.snapshot.source).toBe("demo");
  const card = await call(`/api/share/${slug}/card.png`);
  expect(card.res.headers.get("content-type")).toBe("image/png");
  expect((await call("/api/share/doesnotexist")).status).toBe(404);
});

test("meta routes are gated until env is configured", async () => {
  const status = await call("/api/meta/status");
  expect(status.json.configured).toBe(false);
  const login = await call("/api/meta/login");
  expect(login.status).toBe(302);
  expect(login.res.headers.get("location")).toBe("/connect?error=not_configured");
  expect((await call("/api/meta/assets")).status).toBe(401);
  expect((await call("/api/wraps/x")).status).toBe(401);
});

test("login redirect with config, state check on callback", async () => {
  process.env.META_APP_ID = "111";
  process.env.META_APP_SECRET = "app-secret";
  process.env.META_CONFIG_ID = "cfg_1";
  process.env.TOKEN_ENC_KEY = randomBytes(32).toString("base64");
  try {
    const login = await call("/api/meta/login");
    const loc = new URL(login.res.headers.get("location")!);
    expect(loc.hostname).toBe("www.facebook.com");
    expect(loc.searchParams.get("config_id")).toBe("cfg_1");
    expect(loc.searchParams.get("redirect_uri")).toBe("http://localhost/api/meta/callback");
    const bad = await call(`/api/meta/callback?code=x&state=${loc.searchParams.get("state")}`);
    expect(bad.res.headers.get("location")).toBe("/connect?error=state"); // no state cookie
  } finally {
    delete process.env.META_APP_ID;
  }
});

test("owner sessions see their wraps; deletion callback wipes everything", async () => {
  process.env.META_APP_ID = "111";
  process.env.META_APP_SECRET = "app-secret";
  process.env.TOKEN_ENC_KEY = randomBytes(32).toString("base64");
  try {
    const sealed = encrypt("EAAB-secret-token");
    await poolQuery(`INSERT INTO connections (id, meta_user_id, token_enc) VALUES ('conn1', 'fbuser1', $1)`, [sealed]);
    await poolQuery(`INSERT INTO sessions (id, connection_id, expires_at) VALUES ('sess1', 'conn1', now() + interval '1 day')`);
    const digest = computeDigest(generateDemo("ironclad")!);
    const recap = await composeRecap({ digest, subject: "t" });
    await poolQuery(`INSERT INTO wraps (id, connection_id, year, status, digest, recap) VALUES ('w1','conn1',2026,'ready',$1,$2)`, [JSON.stringify(digest), JSON.stringify(recap)]);
    const stored = await poolQuery(`SELECT token_enc FROM connections WHERE id='conn1'`);
    expect(String(stored.rows[0]!.token_enc)).not.toContain("EAAB");

    const cookie = { headers: { cookie: "bw_session=sess1" } };
    const w = await call("/api/wraps/w1", cookie);
    expect(w.json.digest.brand.name).toBe("Ironclad Studio");
    const other = await call("/api/wraps/w1", { headers: { cookie: "bw_session=nope" } });
    expect(other.status).toBe(401);

    const share = await call("/api/share", { method: "POST", headers: { "content-type": "application/json", cookie: "bw_session=sess1" }, body: JSON.stringify({ wrapId: "w1" }) });
    expect(share.status).toBe(201);
    const snap = await call(`/api/share/${share.json.slug}`);
    expect(snap.json.snapshot.stats.spend).toBeNull();

    const forged = await call("/api/meta/data-deletion", { method: "POST", body: new URLSearchParams({ signed_request: signRequestForTest({ user_id: "fbuser1" }, "wrong") }) });
    expect(forged.status).toBe(400);
    const del = await call("/api/meta/data-deletion", { method: "POST", body: new URLSearchParams({ signed_request: signRequestForTest({ user_id: "fbuser1" }, "app-secret") }) });
    expect(del.status).toBe(200);
    expect(del.json.url).toContain(`/data-deletion?code=${del.json.confirmation_code}`);
    const left = await poolQuery(`SELECT (SELECT count(*) FROM connections)::int AS c, (SELECT count(*) FROM wraps)::int AS w, (SELECT count(*) FROM sessions)::int AS s, (SELECT count(*) FROM shares WHERE wrap_id IS NOT NULL)::int AS sh`);
    expect(left.rows[0]).toMatchObject({ c: 0, w: 0, s: 0, sh: 0 });
    const status = await call(`/api/deletion/${del.json.confirmation_code}`);
    expect(status.json.status).toBe("completed");
  } finally {
    delete process.env.META_APP_ID;
  }
});

test("live AI can never run under tests, even with AI_MODE=live", async () => {
  process.env.AI_MODE = "live";
  try {
    expect(liveCallAllowed()).toBe(false);
    const r = await composeRecap({ digest: computeDigest(generateDemo("lumiere")!), subject: "demo:lumiere" });
    expect(r.mode).toBe("mock");
    const runs = await poolQuery(`SELECT count(*)::int AS n FROM ai_runs`);
    expect(runs.rows[0]!.n).toBe(0);
  } finally {
    process.env.AI_MODE = "mock";
  }
});

test("AI caps count live runs per day, per IP-hour and per subject", async () => {
  await poolQuery(`INSERT INTO ai_runs (subject, ip_hash, mode, input_hash) VALUES ('wrap:a','ip1','live','h1'), ('wrap:a','ip1','live','h2'), ('wrap:b','ip2','live','h3'), ('wrap:a','ip1','mock','h4')`);
  await poolQuery(`INSERT INTO ai_runs (subject, ip_hash, mode, input_hash, created_at) VALUES ('wrap:a','ip1','live','h5', now() - interval '2 hours')`);
  const u = await aiUsage("wrap:a", "ip1");
  expect(u).toEqual({ globalDay: 4, subjectDay: 3, ipHour: 2 });
  process.env.AI_DAILY_CAP = "0";
  expect(aiCaps().globalPerDay).toBe(0);
  delete process.env.AI_DAILY_CAP;
  expect(aiCaps().globalPerDay).toBe(150);
  await poolQuery(`DELETE FROM ai_runs`);
});

test("retention purge removes connections unused for 90 days", async () => {
  process.env.TOKEN_ENC_KEY = randomBytes(32).toString("base64");
  await poolQuery(`INSERT INTO connections (id, meta_user_id, token_enc, updated_at) VALUES ('old','u-old',$1, now() - interval '91 days'), ('new','u-new',$1, now())`, [encrypt("t")]);
  await purgeStale();
  const r = await poolQuery(`SELECT id FROM connections ORDER BY id`);
  expect(r.rows.map((x) => x.id)).toEqual(["new"]);
  await poolQuery(`DELETE FROM connections`);
});
