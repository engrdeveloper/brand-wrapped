// Facebook Login for Business (manual flow).
// Docs: https://developers.facebook.com/documentation/facebook-login/facebook-login-for-business
//       https://developers.facebook.com/docs/facebook-login/guides/advanced/manual-flow
import { GRAPH_HOST, Graph } from "./graph.ts";
import { META_SCOPES, type MetaConfig } from "./config.ts";

export function loginUrl(cfg: MetaConfig, redirectUri: string, state: string): string {
  const u = new URL(`https://www.facebook.com/${cfg.version}/dialog/oauth`);
  u.searchParams.set("client_id", cfg.appId);
  u.searchParams.set("redirect_uri", redirectUri);
  u.searchParams.set("state", state);
  if (cfg.configId) {
    // FBLfB: the configuration holds the permissions and the token type.
    // response_type=code is required for System User access tokens.
    u.searchParams.set("config_id", cfg.configId);
    u.searchParams.set("response_type", "code");
    u.searchParams.set("override_default_response_type", "true");
  } else {
    u.searchParams.set("response_type", "code");
    u.searchParams.set("scope", META_SCOPES.join(","));
  }
  return u.toString();
}

export interface TokenResult {
  accessToken: string;
  tokenType: string;
  expiresAt: Date | null;
}

export async function exchangeCode(cfg: MetaConfig, redirectUri: string, code: string, fetchImpl: typeof fetch = fetch): Promise<TokenResult> {
  const u = new URL(`${GRAPH_HOST}/${cfg.version}/oauth/access_token`);
  u.searchParams.set("client_id", cfg.appId);
  u.searchParams.set("client_secret", cfg.appSecret);
  u.searchParams.set("redirect_uri", redirectUri);
  u.searchParams.set("code", code);
  const res = await fetchImpl(u, { method: "GET" });
  const body = (await res.json().catch(() => ({}))) as { access_token?: string; token_type?: string; expires_in?: number; error?: { message?: string } };
  if (!res.ok || !body.access_token) throw new Error(body.error?.message ?? "Code exchange failed");
  let token: TokenResult = {
    accessToken: body.access_token,
    tokenType: body.token_type ?? "bearer",
    expiresAt: body.expires_in ? new Date(Date.now() + body.expires_in * 1000) : null,
  };
  // A User access token (short-lived) is swapped for a long-lived one (~60 days).
  // System User tokens from a FBLfB configuration are returned without expires_in.
  if (body.expires_in && body.expires_in < 24 * 3600) {
    token = await longLived(cfg, token.accessToken, fetchImpl).catch(() => token);
  }
  return token;
}

async function longLived(cfg: MetaConfig, shortToken: string, fetchImpl: typeof fetch): Promise<TokenResult> {
  const u = new URL(`${GRAPH_HOST}/${cfg.version}/oauth/access_token`);
  u.searchParams.set("grant_type", "fb_exchange_token");
  u.searchParams.set("client_id", cfg.appId);
  u.searchParams.set("client_secret", cfg.appSecret);
  u.searchParams.set("fb_exchange_token", shortToken);
  const res = await fetchImpl(u);
  const body = (await res.json()) as { access_token?: string; token_type?: string; expires_in?: number };
  if (!body.access_token) throw new Error("Long-lived exchange failed");
  return {
    accessToken: body.access_token,
    tokenType: body.token_type ?? "bearer",
    expiresAt: body.expires_in ? new Date(Date.now() + body.expires_in * 1000) : null,
  };
}

export async function whoAmI(graph: Graph): Promise<{ id: string; name?: string; clientBusinessId?: string }> {
  const me = await graph.get<{ id: string; name?: string }>("me", { fields: "id,name" });
  let clientBusinessId: string | undefined;
  try {
    // Only present on Business Integration System User tokens.
    const b = await graph.get<{ client_business_id?: string }>("me", { fields: "client_business_id" });
    clientBusinessId = b.client_business_id;
  } catch {
    /* user tokens do not have this field */
  }
  return { id: me.id, name: me.name, clientBusinessId };
}

export async function grantedPermissions(graph: Graph): Promise<string[]> {
  const res = await graph.get<{ data?: { permission: string; status: string }[] }>("me/permissions");
  return (res.data ?? []).filter((p) => p.status === "granted").map((p) => p.permission);
}
