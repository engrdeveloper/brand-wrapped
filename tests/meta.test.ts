import { expect, test } from "vitest";
import { computeDigest } from "../shared/digest";
import { Graph, GraphError } from "../server/meta/graph";
import { loginUrl, exchangeCode } from "../server/meta/oauth";
import { listAssets, pickResultKind, syncDataset } from "../server/meta/sync";
import { appSecretProof } from "../server/crypto";

type Route = (u: URL, method: string) => unknown;

function fakeFetch(route: Route, seen: URL[] = []): typeof fetch {
  return (async (input: RequestInfo | URL, init?: RequestInit) => {
    const u = new URL(String(input));
    seen.push(u);
    const body = route(u, init?.method ?? "GET");
    if (body instanceof Response) return body;
    return new Response(JSON.stringify(body), { status: 200, headers: { "content-type": "application/json" } });
  }) as typeof fetch;
}

const cfg = { appId: "111", appSecret: "shh", version: "v27.0", configId: "cfg_9" };

test("login url uses config_id and response_type=code", () => {
  const u = new URL(loginUrl(cfg, "https://example.test/api/meta/callback", "st4te"));
  expect(u.origin + u.pathname).toBe("https://www.facebook.com/v27.0/dialog/oauth");
  expect(u.searchParams.get("config_id")).toBe("cfg_9");
  expect(u.searchParams.get("response_type")).toBe("code");
  expect(u.searchParams.get("state")).toBe("st4te");
  expect(u.searchParams.get("scope")).toBeNull();
  const plain = new URL(loginUrl({ ...cfg, configId: undefined }, "https://x/cb", "s"));
  expect(plain.searchParams.get("scope")).toContain("ads_read");
});

test("code exchange swaps a short-lived user token for a long-lived one", async () => {
  const seen: URL[] = [];
  const f = fakeFetch((u) => {
    if (u.searchParams.get("grant_type") === "fb_exchange_token") return { access_token: "LONG", expires_in: 5_184_000 };
    return { access_token: "SHORT", token_type: "bearer", expires_in: 3600 };
  }, seen);
  const t = await exchangeCode(cfg, "https://x/cb", "abc", f);
  expect(t.accessToken).toBe("LONG");
  expect(seen[0]!.searchParams.get("code")).toBe("abc");
  const sys = await exchangeCode(cfg, "https://x/cb", "abc", fakeFetch(() => ({ access_token: "SYSTEM" })));
  expect(sys.accessToken).toBe("SYSTEM");
  expect(sys.expiresAt).toBeNull();
});

test("graph client adds appsecret_proof, pages, and retries rate limits", async () => {
  let calls = 0;
  const seen: URL[] = [];
  const g = new Graph({
    token: "TOK",
    appSecret: "shh",
    version: "v27.0",
    sleep: async () => undefined,
    fetchImpl: fakeFetch((u) => {
      calls++;
      if (calls === 1) return new Response(JSON.stringify({ error: { code: 17, message: "User request limit reached" } }), { status: 400 });
      if (!u.searchParams.get("after")) return { data: [{ id: 1 }, { id: 2 }], paging: { next: "https://graph.facebook.com/v27.0/x?after=c2&access_token=TOK" } };
      return { data: [{ id: 3 }] };
    }, seen),
  });
  const items = await g.all<{ id: number }>("x");
  expect(items.map((i) => i.id)).toEqual([1, 2, 3]);
  expect(seen.every((u) => u.searchParams.get("appsecret_proof") === appSecretProof("TOK", "shh"))).toBe(true);
  const bad = new Graph({ token: "T", appSecret: "s", version: "v27.0", fetchImpl: fakeFetch(() => new Response(JSON.stringify({ error: { code: 190, message: "expired" } }), { status: 401 })) });
  await expect(bad.get("me")).rejects.toBeInstanceOf(GraphError);
});

test("result kind prefers purchases, then leads, then messaging", () => {
  expect(pickResultKind([{ date_start: "", actions: [{ action_type: "lead", value: "3" }, { action_type: "omni_purchase", value: "1" }] }]).kind).toBe("purchase");
  expect(pickResultKind([{ date_start: "", actions: [{ action_type: "link_click", value: "9" }] }]).kind).toBe("link_click");
});

test("sync normalizes Meta responses into a dataset the digest understands", async () => {
  const route: Route = (u, method) => {
    const p = u.pathname.replace("/v27.0/", "");
    const q = Object.fromEntries(u.searchParams);
    if (p === "act_1" ) return { id: "act_1", name: "Acme Ads", currency: "EUR", timezone_offset_hours_utc: 1 };
    if (p === "act_1/insights" && method === "POST") return { report_run_id: "rr_1" };
    if (p === "rr_1") return { async_status: "Job Completed", async_percent_completion: 100 };
    if (p === "rr_1/insights")
      return {
        data: [
          { ad_id: "a1", adset_id: "s1", campaign_id: "c1", date_start: "2026-03-01", spend: "100", impressions: "10000", reach: "8000", inline_link_clicks: "120", actions: [{ action_type: "omni_purchase", value: "10" }], action_values: [{ action_type: "omni_purchase", value: "600" }] },
          { ad_id: "a2", adset_id: "s1", campaign_id: "c1", date_start: "2026-03-01", spend: "100", impressions: "9000", reach: "7000", inline_link_clicks: "40", actions: [{ action_type: "omni_purchase", value: "2" }], action_values: [{ action_type: "omni_purchase", value: "100" }] },
        ],
      };
    if (p === "act_1/insights" && q.breakdowns === "age,gender") return { data: [{ adset_id: "s1", age: "25-34", gender: "female", spend: "200", impressions: "19000", actions: [{ action_type: "omni_purchase", value: "12" }] }] };
    if (p === "act_1/insights" && q.breakdowns) return { data: [{ adset_id: "s1", publisher_platform: "instagram", platform_position: "instagram_reels", spend: "200", impressions: "19000", actions: [{ action_type: "omni_purchase", value: "12" }] }] };
    if (p === "act_1/insights") return { data: [{ reach: "12000" }] };
    if (p === "" && q.fields?.startsWith("id,name,adset_id"))
      return {
        a1: { id: "a1", name: "UGC win", adset_id: "s1", campaign_id: "c1", created_time: "2026-02-01T00:00:00+0000", creative: { body: "POV: it works", thumbnail_url: "https://scontent.example/t1.jpg" } },
        a2: { id: "a2", name: "Static", adset_id: "s1", campaign_id: "c1", created_time: "2026-02-01T00:00:00+0000", creative: { body: "Our product.", video_id: "v1" } },
      };
    if (p === "" && q.fields?.startsWith("id,name,campaign_id")) return { s1: { id: "s1", name: "Broad", campaign_id: "c1", targeting: { age_min: 25, age_max: 45, geo_locations: { countries: ["FR"] } } } };
    if (p === "" && q.fields === "id,name,objective,status") return { c1: { id: "c1", name: "Sales", objective: "OUTCOME_SALES", status: "ACTIVE" } };
    if (p === "me/accounts") return { data: [{ id: "pg1", name: "Acme", access_token: "PAGE_TOKEN", followers_count: 900 }] };
    if (p === "pg1/posts") {
      expect(u.searchParams.get("access_token")).toBe("PAGE_TOKEN");
      return { data: [{ id: "pg1_1", message: "Behind the scenes with our team", created_time: "2026-05-04T08:00:00+0000", reactions: { summary: { total_count: 40 } }, comments: { summary: { total_count: 4 } }, shares: { count: 2 } }] };
    }
    if (p === "" && q.fields?.startsWith("insights.metric")) return { pg1_1: { insights: { data: [{ name: "post_media_view", values: [{ value: 1500 }] }, { name: "post_total_media_view_unique", values: [{ value: 1100 }] }] } } };
    if (p === "pg1/insights") return { data: [{ values: [{ value: 850 }] }] };
    if (p === "ig1") return { id: "ig1", username: "acme", followers_count: 3000 };
    if (p === "ig1/media")
      return { data: [{ id: "m1", caption: "3 tips for summer skin", media_type: "VIDEO", media_product_type: "REELS", timestamp: "2026-06-01T17:00:00+0000", like_count: 200, comments_count: 10 }, { id: "m0", caption: "old", media_type: "IMAGE", timestamp: "2025-12-30T10:00:00+0000" }] };
    if (p === "m1/insights") return { data: [{ name: "views", values: [{ value: 9000 }] }, { name: "reach", values: [{ value: 5000 }] }, { name: "saved", values: [{ value: 30 }] }, { name: "shares", values: [{ value: 12 }] }] };
    throw new Error(`unexpected ${method} ${p} ${JSON.stringify(q)}`);
  };
  const g = new Graph({ token: "USER", appSecret: "shh", version: "v27.0", sleep: async () => undefined, fetchImpl: fakeFetch(route) });
  const steps: string[] = [];
  const data = await syncDataset(g, { adAccountId: "act_1", pageId: "pg1", instagramId: "ig1", year: 2026 }, (s) => {
    steps.push(s);
  });
  expect(steps[0]).toBe("Reading ad account");
  expect(data.brand.currency).toBe("EUR");
  expect(data.brand.resultKind).toBe("purchase");
  expect(data.adDays).toHaveLength(2);
  expect(data.ads.find((a) => a.id === "a2")?.creative.format).toBe("video");
  expect(data.adSets[0]?.audience).toContain("25–45");
  expect(data.posts.map((p) => p.id)).toEqual(["pg1_1", "m1"]);
  expect(data.posts[0]?.createdTime).toBe("2026-05-04T09:00:00.000Z");
  expect(data.posts[1]).toMatchObject({ type: "reel", views: 9000, reach: 5000, saves: 30 });
  expect(data.followers.facebookStart).toBe(850);
  expect(data.followers.instagramStart).toBeNull();
  const d = computeDigest(data);
  expect(d.ads.spend).toBe(200);
  expect(d.ads.results).toBe(12);
  expect(d.ads.roas).toBeCloseTo(3.5);
  expect(d.ads.placements[0]?.label).toBe("Instagram Reels");
  expect(d.organic.instagram.growth).toBeNull();
});

test("asset listing maps ad accounts, pages and linked instagram", async () => {
  const g = new Graph({
    token: "T",
    appSecret: "s",
    version: "v27.0",
    fetchImpl: fakeFetch((u) =>
      u.pathname.endsWith("me/adaccounts")
        ? { data: [{ id: "act_1", name: "A", currency: "USD", timezone_name: "America/Chicago", account_status: 1 }] }
        : { data: [{ id: "p1", name: "P", tasks: ["ANALYZE"], followers_count: 10, instagram_business_account: { id: "ig1", username: "pp", followers_count: 20 } }] },
    ),
  });
  const a = await listAssets(g);
  expect(a.adAccounts[0]?.id).toBe("act_1");
  expect(a.pages[0]?.instagram?.username).toBe("pp");
});
