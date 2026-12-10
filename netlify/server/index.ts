import type { Config, Context } from "@netlify/server";
import app from "../../server/app.ts";

// Locally, Netlify ignores `path`, so this server also receives frontend
// requests. Production only routes /api/* here; static files and the SPA
// redirects handle the rest. Proxy the others to Vite during `netlify dev`.
const viteOrigin = "http://127.0.0.1:5173";

function devProxyNeeded(): boolean {
  const context = process.env.CONTEXT;
  return context !== "production" && context !== "deploy-preview" && context !== "branch-deploy";
}

async function proxyToVite(req: Request): Promise<Response> {
  if (req.headers.get("upgrade")) {
    return new Response(null, { status: 204 });
  }
  const url = new URL(req.url);
  const target = new URL(`${url.pathname}${url.search}`, viteOrigin);
  const headers = new Headers(req.headers);
  headers.delete("host");
  return fetch(target, {
    method: req.method,
    headers,
    body: req.method === "GET" || req.method === "HEAD" ? undefined : req.body,
    redirect: "manual",
  });
}

export default async function handler(req: Request, context: Context): Promise<Response> {
  void context;
  const url = new URL(req.url);
  if (!url.pathname.startsWith("/api/") && devProxyNeeded()) {
    return proxyToVite(req);
  }
  return app.fetch(req);
}

export const config: Config = {
  path: "/api/*",
};
