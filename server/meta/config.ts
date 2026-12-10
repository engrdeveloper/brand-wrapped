import { envVar } from "../db.ts";

// Permissions requested through Facebook Login for Business. With a config_id, the
// configuration in the App Dashboard decides the permissions; this list is used
// only for the plain OAuth fallback and is shown on the connect page.
export const META_SCOPES = [
  "ads_read",
  "business_management",
  "pages_show_list",
  "pages_read_engagement",
  "read_insights",
  "instagram_basic",
  "instagram_manage_insights",
];

export interface MetaConfig {
  appId: string;
  appSecret: string;
  configId?: string;
  version: string;
  redirectUri?: string;
}

export function metaConfig(): MetaConfig | null {
  const appId = envVar("META_APP_ID");
  const appSecret = envVar("META_APP_SECRET");
  const key = envVar("TOKEN_ENC_KEY");
  if (!appId || !appSecret || !key) return null;
  return {
    appId,
    appSecret,
    configId: envVar("META_CONFIG_ID"),
    version: envVar("META_GRAPH_VERSION") ?? "v27.0",
    redirectUri: envVar("META_REDIRECT_URI"),
  };
}

export function redirectUriFor(requestUrl: string, cfg: MetaConfig): string {
  if (cfg.redirectUri) return cfg.redirectUri;
  const u = new URL(requestUrl);
  return `${u.origin}/api/meta/callback`;
}
