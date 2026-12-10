import { Hono, type Context } from "hono";
import { getCookie, setCookie, deleteCookie } from "hono/cookie";
import { DEMO_IDS, demoBrandList, generateDemo } from "../shared/demo.ts";
import { computeDigest, type Digest } from "../shared/digest.ts";
import { cardSvg, makeSnapshot, type ShareSnapshot } from "../shared/share.ts";
import type { Recap } from "../shared/recap.ts";
import { composeRecap, killSwitchOn, resolveAiMode, aiCaps } from "./ai.ts";
import { svgToPng } from "./card.ts";
import { decrypt, encrypt, parseSignedRequest, randomId, shortCode } from "./crypto.ts";
import { envVar, poolQuery } from "./db.ts";
import { metaConfig, redirectUriFor, META_SCOPES } from "./meta/config.ts";
import { Graph } from "./meta/graph.ts";
import { exchangeCode, grantedPermissions, loginUrl, whoAmI } from "./meta/oauth.ts";
import { listAssets, syncDataset } from "./meta/sync.ts";

const app = new Hono().basePath("/api");
const SESSION = "bw_session";

const demoCache = new Map<string, { digest: Digest; recap: Recap }>();
async function demoWrap(id: string, ip?: string) {
  const hit = demoCache.get(id);
  if (hit && hit.recap.mode === "mock" && resolveAiMode() === "mock") return hit;
  const data = generateDemo(id);
  if (!data) return null;
  const digest = computeDigest(data);
  const recap = await composeRecap({ digest, subject: `demo:${id}`, ip });
  const out = { digest, recap };
  demoCache.set(id, out);
  return out;
}

function clientIp(c: Context): string | undefined {
  return c.req.header("x-nf-client-connection-ip") ?? c.req.header("x-forwarded-for")?.split(",")[0]?.trim() ?? undefined;
}

function secureCookies(c: Context) {
  return new URL(c.req.url).protocol === "https:";
}

async function sessionConnection(c: Context): Promise<{ connectionId: string; token: string; metaUserId: string } | null> {
  const sid = getCookie(c, SESSION);
  if (!sid) return null;
  const r = await poolQuery(
    `SELECT s.connection_id, c.token_enc, c.meta_user_id FROM sessions s JOIN connections c ON c.id = s.connection_id WHERE s.id = $1 AND s.expires_at > now()`,
    [sid],
  );
  const row = r.rows[0];
  if (!row) return null;
  await poolQuery(`UPDATE connections SET updated_at = now() WHERE id = $1 AND updated_at < now() - interval '1 hour'`, [row.connection_id]);
  return { connectionId: String(row.connection_id), token: decrypt(String(row.token_enc)), metaUserId: String(row.meta_user_id) };
}

function graphFor(token: string) {
  const cfg = metaConfig();
  if (!cfg) throw new Error("Meta is not configured");
  return new Graph({ token, appSecret: cfg.appSecret, version: cfg.version, maxCalls: Number(envVar("META_SYNC_MAX_CALLS") ?? 1500) });
}

app.onError((err, c) => {
  console.error("api error", err instanceof Error ? err.message : err);
  return c.json({ error: "Something went wrong" }, 500);
});

app.get("/health", (c) =>
  c.json({
    ok: true,
    aiMode: resolveAiMode(),
    aiKillSwitch: killSwitchOn(),
    metaConfigured: Boolean(metaConfig()),
  }),
);

// ---------- Demo ----------
app.get("/demo", (c) => c.json({ brands: demoBrandList() }));

app.get("/demo/:id", async (c) => {
  const wrap = await demoWrap(c.req.param("id"), clientIp(c));
  if (!wrap) return c.json({ error: "Unknown demo brand" }, 404);
  c.header("cache-control", "public, max-age=300");
  return c.json(wrap);
});

app.get("/demo/:id/:file{card\\.(?:png|svg)}", async (c) => {
  const wrap = await demoWrap(c.req.param("id"));
  if (!wrap) return c.json({ error: "Unknown demo brand" }, 404);
  const format = c.req.query("format") === "post" ? "post" : "og";
  return renderCard(c, makeSnapshot(wrap.digest, wrap.recap, { showSpend: true }), format, (c.req.param("file") ?? "").endsWith(".png") ? "png" : "svg");
});

async function renderCard(c: Context, snap: ShareSnapshot, format: "og" | "post", ext: string) {
  const svg = cardSvg(snap, format);
  if (ext === "png") {
    try {
      const png = await svgToPng(svg, format === "og" ? 1200 : 1080);
      return c.body(png as unknown as ArrayBuffer, 200, { "content-type": "image/png", "cache-control": "public, max-age=3600" });
    } catch (e) {
      console.error("png render failed, serving svg", e instanceof Error ? e.message : e);
    }
  }
  return c.body(svg, 200, { "content-type": "image/svg+xml; charset=utf-8", "cache-control": "public, max-age=3600" });
}

// ---------- Shares ----------
app.post("/share", async (c) => {
  const body = (await c.req.json().catch(() => ({}))) as { demo?: string; wrapId?: string; showSpend?: boolean };
  let snap: ShareSnapshot | null = null;
  let wrapId: string | null = null;
  let demo: string | null = null;
  if (body.demo) {
    const w = await demoWrap(body.demo);
    if (!w) return c.json({ error: "Unknown demo brand" }, 404);
    snap = makeSnapshot(w.digest, w.recap, { showSpend: body.showSpend !== false });
    demo = body.demo;
  } else if (body.wrapId) {
    const conn = await sessionConnection(c);
    if (!conn) return c.json({ error: "Sign in again to share this wrap" }, 401);
    const r = await poolQuery(`SELECT digest, recap FROM wraps WHERE id = $1 AND connection_id = $2 AND status = 'ready'`, [body.wrapId, conn.connectionId]);
    const row = r.rows[0];
    if (!row) return c.json({ error: "Wrap not found" }, 404);
    // Live wraps hide spend unless the owner opts in.
    snap = makeSnapshot(row.digest as Digest, row.recap as Recap, { showSpend: body.showSpend === true });
    wrapId = body.wrapId;
  } else return c.json({ error: "Nothing to share" }, 400);
  const slug = shortCode(8);
  await poolQuery(`INSERT INTO shares (slug, wrap_id, demo_brand, snapshot) VALUES ($1, $2, $3, $4)`, [slug, wrapId, demo, JSON.stringify(snap)]);
  return c.json({ slug, url: `/s/${slug}` }, 201);
});

app.get("/share/:slug", async (c) => {
  const r = await poolQuery(`UPDATE shares SET views = views + 1 WHERE slug = $1 RETURNING snapshot, created_at`, [c.req.param("slug")]);
  const row = r.rows[0];
  if (!row) return c.json({ error: "This share link doesn't exist or was deleted" }, 404);
  return c.json({ snapshot: row.snapshot, createdAt: row.created_at });
});

app.get("/share/:slug/:file{card\\.(?:png|svg)}", async (c) => {
  const r = await poolQuery(`SELECT snapshot FROM shares WHERE slug = $1`, [c.req.param("slug")]);
  const row = r.rows[0];
  if (!row) return c.json({ error: "Not found" }, 404);
  return renderCard(c, row.snapshot as ShareSnapshot, c.req.query("format") === "post" ? "post" : "og", (c.req.param("file") ?? "").endsWith(".png") ? "png" : "svg");
});

// ---------- Meta connect ----------
app.get("/meta/status", async (c) => {
  const cfg = metaConfig();
  const base = { configured: Boolean(cfg), scopes: META_SCOPES, usesConfigId: Boolean(cfg?.configId) };
  if (!cfg) return c.json({ ...base, connected: false });
  const conn = await sessionConnection(c).catch(() => null);
  if (!conn) return c.json({ ...base, connected: false });
  const wraps = await poolQuery(`SELECT id, year, status, progress, error, created_at FROM wraps WHERE connection_id = $1 ORDER BY created_at DESC LIMIT 10`, [conn.connectionId]);
  return c.json({ ...base, connected: true, wraps: wraps.rows });
});

app.get("/meta/login", async (c) => {
  const cfg = metaConfig();
  if (!cfg) return c.redirect("/connect?error=not_configured");
  await purgeStale().catch(() => undefined);
  const state = randomId(24);
  await poolQuery(`INSERT INTO oauth_states (state) VALUES ($1)`, [state]);
  setCookie(c, "bw_oauth", state, { httpOnly: true, secure: secureCookies(c), sameSite: "Lax", path: "/api/meta", maxAge: 600 });
  return c.redirect(loginUrl(cfg, redirectUriFor(c.req.url, cfg), state));
});

app.get("/meta/callback", async (c) => {
  const cfg = metaConfig();
  if (!cfg) return c.redirect("/connect?error=not_configured");
  const { code, state, error } = c.req.query();
  if (error) return c.redirect(`/connect?error=${encodeURIComponent(error)}`);
  const cookieState = getCookie(c, "bw_oauth");
  deleteCookie(c, "bw_oauth", { path: "/api/meta" });
  if (!code || !state || state !== cookieState) return c.redirect("/connect?error=state");
  const used = await poolQuery(
    `UPDATE oauth_states SET used_at = now() WHERE state = $1 AND used_at IS NULL AND created_at > now() - interval '10 minutes' RETURNING state`,
    [state],
  );
  if (!used.rows.length) return c.redirect("/connect?error=state");
  try {
    const token = await exchangeCode(cfg, redirectUriFor(c.req.url, cfg), code);
    const graph = graphFor(token.accessToken);
    const me = await whoAmI(graph);
    const scopes = await grantedPermissions(graph).catch(() => [] as string[]);
    const connectionId = randomId(12);
    await poolQuery(
      `INSERT INTO connections (id, meta_user_id, client_business_id, token_enc, token_type, expires_at, scopes) VALUES ($1,$2,$3,$4,$5,$6,$7)`,
      [connectionId, me.id, me.clientBusinessId ?? null, encrypt(token.accessToken), token.tokenType, token.expiresAt, scopes],
    );
    const sid = randomId(24);
    await poolQuery(`INSERT INTO sessions (id, connection_id, expires_at) VALUES ($1, $2, now() + interval '7 days')`, [sid, connectionId]);
    setCookie(c, SESSION, sid, { httpOnly: true, secure: secureCookies(c), sameSite: "Lax", path: "/", maxAge: 7 * 24 * 3600 });
    return c.redirect("/connect?step=pick");
  } catch (e) {
    console.error("meta callback failed", e instanceof Error ? e.message : e);
    return c.redirect("/connect?error=exchange");
  }
});

app.get("/meta/assets", async (c) => {
  const conn = await sessionConnection(c);
  if (!conn) return c.json({ error: "Not connected" }, 401);
  return c.json(await listAssets(graphFor(conn.token)));
});

app.post("/meta/sync", async (c) => {
  const conn = await sessionConnection(c);
  if (!conn) return c.json({ error: "Not connected" }, 401);
  const body = (await c.req.json().catch(() => ({}))) as { adAccountId?: string; pageId?: string; instagramId?: string; year?: number };
  if (!body.adAccountId && !body.pageId && !body.instagramId) return c.json({ error: "Pick at least one account" }, 400);
  const year = body.year && body.year >= 2023 && body.year <= new Date().getFullYear() ? body.year : new Date().getFullYear();
  const id = randomId(10);
  const selection = { adAccountId: body.adAccountId, pageId: body.pageId, instagramId: body.instagramId, year };
  await poolQuery(`INSERT INTO wraps (id, connection_id, year, selection, status) VALUES ($1,$2,$3,$4,'syncing')`, [id, conn.connectionId, year, JSON.stringify(selection)]);
  // Netlify Server is a long-lived Node process, so the sync keeps running after the response.
  void runSync(id, conn.token, selection, clientIp(c));
  return c.json({ id, status: "syncing" }, 202);
});

async function runSync(id: string, token: string, selection: { adAccountId?: string; pageId?: string; instagramId?: string; year: number }, ip?: string) {
  try {
    const graph = graphFor(token);
    const dataset = await syncDataset(graph, selection, async (step) => {
      await poolQuery(`UPDATE wraps SET progress = $2 WHERE id = $1`, [id, step]);
    });
    const digest = computeDigest(dataset);
    const recap = await composeRecap({ digest, subject: `wrap:${id}`, ip });
    await poolQuery(`UPDATE wraps SET status='ready', progress=NULL, dataset=$2, digest=$3, recap=$4, synced_at=now() WHERE id=$1`, [
      id,
      JSON.stringify(dataset),
      JSON.stringify(digest),
      JSON.stringify(recap),
    ]);
  } catch (e) {
    await poolQuery(`UPDATE wraps SET status='error', error=$2 WHERE id=$1`, [id, e instanceof Error ? e.message.slice(0, 300) : "Sync failed"]).catch(() => undefined);
  }
}

app.get("/wraps/:id", async (c) => {
  const conn = await sessionConnection(c);
  if (!conn) return c.json({ error: "Not connected" }, 401);
  const r = await poolQuery(`SELECT id, status, progress, error, digest, recap FROM wraps WHERE id = $1 AND connection_id = $2`, [c.req.param("id"), conn.connectionId]);
  const row = r.rows[0];
  if (!row) return c.json({ error: "Not found" }, 404);
  return c.json(row);
});

app.post("/wraps/:id/recap", async (c) => {
  const conn = await sessionConnection(c);
  if (!conn) return c.json({ error: "Not connected" }, 401);
  const r = await poolQuery(`SELECT digest FROM wraps WHERE id = $1 AND connection_id = $2 AND status = 'ready'`, [c.req.param("id"), conn.connectionId]);
  if (!r.rows[0]) return c.json({ error: "Not found" }, 404);
  const recap = await composeRecap({ digest: r.rows[0].digest as Digest, subject: `wrap:${c.req.param("id")}`, ip: clientIp(c) });
  await poolQuery(`UPDATE wraps SET recap = $2 WHERE id = $1`, [c.req.param("id"), JSON.stringify(recap)]);
  return c.json({ recap });
});

// User-initiated: delete my data (connection, token, wraps, shares) and sign out.
app.delete("/me", async (c) => {
  const conn = await sessionConnection(c);
  if (!conn) return c.json({ error: "Not connected" }, 401);
  await deleteUserData(conn.metaUserId);
  deleteCookie(c, SESSION, { path: "/" });
  return c.json({ deleted: true });
});

// Retention promised in the privacy policy: data is removed 90 days after last use.
// Runs opportunistically on login so it needs no scheduler.
export async function purgeStale() {
  await poolQuery(`DELETE FROM sessions WHERE expires_at < now()`);
  await poolQuery(`DELETE FROM connections WHERE updated_at < now() - interval '90 days'`);
  await poolQuery(`DELETE FROM oauth_states WHERE created_at < now() - interval '1 day'`);
}

async function deleteUserData(metaUserId: string) {
  // wraps, sessions and shares cascade from connections.
  await poolQuery(`DELETE FROM connections WHERE meta_user_id = $1`, [metaUserId]);
}

// Meta "Deauthorize callback URL": signed_request POSTed when a user removes the app.
app.post("/meta/deauthorize", async (c) => {
  const cfg = metaConfig();
  if (!cfg) return c.json({ error: "Not configured" }, 503);
  const form = await c.req.parseBody();
  const data = parseSignedRequest(String(form.signed_request ?? ""), cfg.appSecret);
  if (!data?.user_id) return c.json({ error: "Bad signed_request" }, 400);
  await poolQuery(`DELETE FROM sessions WHERE connection_id IN (SELECT id FROM connections WHERE meta_user_id = $1)`, [String(data.user_id)]);
  await poolQuery(`DELETE FROM connections WHERE meta_user_id = $1`, [String(data.user_id)]);
  return c.json({ ok: true });
});

// Meta "Data Deletion Request URL": must return { url, confirmation_code }.
// https://developers.facebook.com/docs/development/create-an-app/app-dashboard/data-deletion-callback
app.post("/meta/data-deletion", async (c) => {
  const cfg = metaConfig();
  if (!cfg) return c.json({ error: "Not configured" }, 503);
  const form = await c.req.parseBody();
  const data = parseSignedRequest(String(form.signed_request ?? ""), cfg.appSecret);
  if (!data?.user_id) return c.json({ error: "Bad signed_request" }, 400);
  const code = shortCode(12);
  await poolQuery(`INSERT INTO deletion_requests (code, meta_user_id, source) VALUES ($1, $2, 'meta_callback')`, [code, String(data.user_id)]);
  await deleteUserData(String(data.user_id));
  await poolQuery(`UPDATE deletion_requests SET status = 'completed', completed_at = now(), meta_user_id = NULL WHERE code = $1`, [code]);
  const origin = new URL(c.req.url).origin;
  return c.json({ url: `${origin}/data-deletion?code=${code}`, confirmation_code: code });
});

app.get("/deletion/:code", async (c) => {
  const r = await poolQuery(`SELECT code, status, created_at, completed_at FROM deletion_requests WHERE code = $1`, [c.req.param("code")]);
  if (!r.rows[0]) return c.json({ error: "Unknown confirmation code" }, 404);
  return c.json(r.rows[0]);
});

app.get("/ai/status", (c) => c.json({ mode: resolveAiMode(), killSwitch: killSwitchOn(), caps: aiCaps() }));

export default app;
export { DEMO_IDS };
