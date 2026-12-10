// Local production-like server for e2e tests, screenshots and the demo video:
// a throwaway local Postgres (@netlify/database-dev), the Hono API, and dist/.
// Never deploys anything and forces AI_MODE=mock.
import { serve } from "@hono/node-server";
import { serveStatic } from "@hono/node-server/serve-static";
import { NetlifyDB } from "@netlify/database-dev";
import { Hono } from "hono";
import { readFileSync } from "node:fs";
import path from "node:path";

process.env.AI_MODE = "mock";
const port = Number(process.env.PORT ?? 8888);
const db = new NetlifyDB({ logger: () => undefined });
process.env.NETLIFY_DB_URL = await db.start();
await db.applyMigrations(path.resolve("netlify/database/migrations"));
const { default: api } = await import("../server/app.ts");

const index = readFileSync(path.resolve("dist/index.html"), "utf8");
const app = new Hono();
app.route("/", api);
app.use("/*", serveStatic({ root: "./dist" }));
app.get("*", (c) => c.html(index));

serve({ fetch: app.fetch, port, hostname: "127.0.0.1" }, () => console.log(`brand-wrapped local server on http://127.0.0.1:${port}`));
const stop = async () => {
  await db.stop().catch(() => undefined);
  process.exit(0);
};
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
