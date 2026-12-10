// AI layer. Default AI_MODE=mock: deterministic copy from shared/recap.ts, no network.
// AI_MODE=live uses Netlify AI Gateway (OpenAI-compatible; the gateway injects
// OPENAI_BASE_URL / OPENAI_API_KEY) with gpt-4.1-mini, behind caps and a kill switch.
import OpenAI from "openai";
import type { Digest } from "../shared/digest.ts";
import { computePlan, mockWords, type Recap, type RecapWords } from "../shared/recap.ts";
import { sha256 } from "./crypto.ts";
import { envVar, poolQuery } from "./db.ts";

export type AiMode = "mock" | "live";

export function resolveAiMode(): AiMode {
  return envVar("AI_MODE") === "live" ? "live" : "mock";
}

export function killSwitchOn(): boolean {
  const v = envVar("AI_KILL_SWITCH");
  return v === "1" || v === "true" || v === "on";
}

export const AI_MODEL = "gpt-4.1-mini";

export function aiCaps() {
  const n = (name: string, fallback: number) => {
    const v = Number(envVar(name));
    return Number.isFinite(v) && v >= 0 && envVar(name) ? v : fallback;
  };
  return {
    globalPerDay: n("AI_DAILY_CAP", 150),
    perIpPerHour: n("AI_IP_HOURLY_CAP", 6),
    perSubjectPerDay: n("AI_SUBJECT_DAILY_CAP", 3),
  };
}

export function liveCallAllowed(): boolean {
  if (resolveAiMode() !== "live") return false;
  if (killSwitchOn()) return false;
  // Tests and e2e runs can never reach the gateway, whatever AI_MODE says.
  if (process.env.VITEST || process.env.PLAYWRIGHT_TEST === "1") return false;
  return true;
}

const WORDS_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["persona", "tagline", "toast", "roast", "creativeInsights", "hookVerdict", "audienceInsight", "organicInsight", "planHeadline", "adNotes"],
  properties: {
    persona: { type: "string" },
    tagline: { type: "string" },
    toast: { type: "array", items: { type: "string" } },
    roast: { type: "array", items: { type: "string" } },
    creativeInsights: {
      type: "array",
      items: { type: "object", additionalProperties: false, required: ["title", "body"], properties: { title: { type: "string" }, body: { type: "string" } } },
    },
    hookVerdict: { type: "string" },
    audienceInsight: { type: "string" },
    organicInsight: { type: "string" },
    planHeadline: { type: "string" },
    adNotes: {
      type: "array",
      items: { type: "object", additionalProperties: false, required: ["adId", "note"], properties: { adId: { type: "string" }, note: { type: "string" } } },
    },
  },
} as const;

// Compact, numbers-only view of the digest for the prompt. No tokens or user IDs.
export function promptPayload(d: Digest) {
  const ad = (a: Digest["ads"]["topAds"][number]) => ({
    id: a.id,
    name: a.name,
    body: a.body.slice(0, 280),
    format: a.format,
    spend: Math.round(a.spend),
    results: a.results,
    costPerResult: a.cpr && Math.round(a.cpr * 100) / 100,
    roas: a.roas && Math.round(a.roas * 100) / 100,
  });
  return {
    brand: { name: d.brand.name, category: d.brand.category, currency: d.brand.currency, resultLabel: d.brand.resultLabel },
    year: d.year,
    ads: {
      spend: Math.round(d.ads.spend),
      results: d.ads.results,
      costPerResult: d.ads.cpr && Math.round(d.ads.cpr * 100) / 100,
      monthlyCostPerResult: d.ads.monthly.map((m) => m.cpr && Math.round(m.cpr * 100) / 100),
      topAds: d.ads.topAds.map(ad),
      wasters: d.ads.wasters.map(ad),
      hooks: d.ads.hooks.map((h) => ({ hook: h.key, share: Math.round(h.share * 100), costPerResult: h.cpr })),
      ages: d.ads.ages.map((h) => ({ age: h.key, costPerResult: h.cpr })),
      placements: d.ads.placements.map((h) => ({ placement: h.label, share: Math.round(h.share * 100), costPerResult: h.cpr })),
    },
    organic: {
      facebook: { posts: d.organic.facebook.posts, engagementRate: d.organic.facebook.engagementRate },
      instagram: { posts: d.organic.instagram.posts, engagementRate: d.organic.instagram.engagementRate },
      topics: d.organic.topics.map((t) => ({ topic: t.topic, posts: t.posts, lift: Math.round(t.lift * 100) / 100 })),
      topCaptions: [...d.organic.topPosts.instagram, ...d.organic.topPosts.facebook].map((p) => p.caption.slice(0, 160)),
    },
  };
}

export async function callLiveModel(d: Digest): Promise<RecapWords> {
  if (!liveCallAllowed()) throw new Error("Live AI is disabled");
  const client = new OpenAI();
  const images = [...d.ads.topAds, ...d.ads.wasters]
    .filter((a) => a.thumbnailUrl)
    .slice(0, 8)
    .map((a) => ({ type: "image_url" as const, image_url: { url: a.thumbnailUrl!, detail: "low" as const } }));
  const completion = await client.chat.completions.create({
    model: AI_MODEL,
    temperature: 0.7,
    max_tokens: 1400,
    response_format: { type: "json_schema", json_schema: { name: "brand_wrapped_recap", strict: true, schema: WORDS_SCHEMA } },
    messages: [
      {
        role: "system",
        content:
          "You write a playful but useful year-in-review for a small business's Meta ads and posts. Use ONLY numbers present in the JSON; never invent figures. " +
          "3 toasts, 3 roasts (funny, never cruel, never about people), 3 creative insights. Images, when given, are thumbnails of the listed top ads then wasters, in order; describe what you see in adNotes. Plain English, short sentences.",
      },
      {
        role: "user",
        content: [{ type: "text", text: JSON.stringify(promptPayload(d)) }, ...images],
      },
    ],
  });
  const raw = JSON.parse(completion.choices[0]?.message?.content ?? "{}") as Omit<RecapWords, "adNotes"> & { adNotes: { adId: string; note: string }[] };
  return { ...raw, adNotes: Object.fromEntries((raw.adNotes ?? []).map((n) => [n.adId, n.note])) };
}

export interface RecapRequest {
  digest: Digest;
  subject: string; // e.g. "demo:lumiere" or "wrap:<id>"
  ip?: string;
  useDb?: boolean;
}

export async function aiUsage(subject: string, ipHash: string | null) {
  const r = await poolQuery(
    `SELECT
       count(*) FILTER (WHERE mode = 'live' AND created_at > now() - interval '1 day')::int AS global_day,
       count(*) FILTER (WHERE mode = 'live' AND subject = $1 AND created_at > now() - interval '1 day')::int AS subject_day,
       count(*) FILTER (WHERE mode = 'live' AND ip_hash = $2 AND created_at > now() - interval '1 hour')::int AS ip_hour
     FROM ai_runs`,
    [subject, ipHash],
  );
  const row = r.rows[0] ?? {};
  return { globalDay: Number(row.global_day ?? 0), subjectDay: Number(row.subject_day ?? 0), ipHour: Number(row.ip_hour ?? 0) };
}

// Returns a recap; never throws. Live only when allowed and under every cap,
// otherwise the deterministic mock. Live results are cached by input hash.
export async function composeRecap(req: RecapRequest): Promise<Recap & { capped?: string }> {
  const plan = computePlan(req.digest);
  if (!liveCallAllowed() || req.useDb === false) {
    return { mode: "mock", ...mockWords(req.digest), plan };
  }
  const inputHash = sha256(JSON.stringify(promptPayload(req.digest)));
  const ipHash = req.ip ? sha256(`ip:${req.ip}`).slice(0, 32) : null;
  try {
    const cached = await poolQuery(`SELECT output FROM ai_runs WHERE input_hash = $1 AND mode = 'live' AND output IS NOT NULL ORDER BY id DESC LIMIT 1`, [inputHash]);
    if (cached.rows[0]?.output) return { mode: "live", ...(cached.rows[0].output as RecapWords), plan };
    const caps = aiCaps();
    const used = await aiUsage(req.subject, ipHash);
    const capped =
      used.globalDay >= caps.globalPerDay ? "global" : used.ipHour >= caps.perIpPerHour ? "ip" : used.subjectDay >= caps.perSubjectPerDay ? "subject" : null;
    if (capped) return { mode: "fallback", ...mockWords(req.digest), plan, capped };
    // Reserve the slot before calling so parallel requests cannot overshoot the cap.
    const run = await poolQuery(`INSERT INTO ai_runs (subject, ip_hash, mode, input_hash) VALUES ($1, $2, 'live', $3) RETURNING id`, [req.subject, ipHash, inputHash]);
    const words = await callLiveModel(req.digest);
    await poolQuery(`UPDATE ai_runs SET output = $2 WHERE id = $1`, [run.rows[0]?.id, JSON.stringify(words)]);
    return { mode: "live", ...words, plan };
  } catch {
    return { mode: "fallback", ...mockWords(req.digest), plan };
  }
}
