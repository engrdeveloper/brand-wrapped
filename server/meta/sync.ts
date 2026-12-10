// Pulls one year of Meta data for the assets a user picked and normalizes it into
// the same Dataset shape the demo uses.
//
// Endpoints (all graph.facebook.com/{version}):
//   /me/adaccounts, /me/accounts                         asset discovery
//   /act_{id}/insights level=ad time_increment=1        daily ad rows (async report run)
//   /act_{id}/insights level=adset breakdowns=age,gender / publisher_platform,platform_position
//   /?ids=...                                            ads+creatives, ad sets, campaigns
//   /{page-id}/posts + post_media_view, post_total_media_view_unique
//   /{ig-user-id}/media + insights views, reach, saved, shares
// Docs: https://developers.facebook.com/docs/marketing-api/insights
//       https://developers.facebook.com/docs/marketing-api/reference/ad-account/insights
//       https://developers.facebook.com/docs/graph-api/reference/insights
//       https://developers.facebook.com/docs/instagram-platform/reference/instagram-media/insights
import type { Ad, AdDay, AdSet, BreakdownRow, Campaign, Currency, Dataset, OrganicPost, ResultKind } from "../../shared/types.ts";
import { Graph, GraphError } from "./graph.ts";

export interface AssetList {
  adAccounts: { id: string; name: string; currency: string; timezone: string; status: number }[];
  pages: { id: string; name: string; followers: number; tasks: string[]; instagram?: { id: string; username: string; followers: number } }[];
}

interface PageWithToken {
  id: string;
  name: string;
  access_token?: string;
  tasks?: string[];
  followers_count?: number;
  fan_count?: number;
  instagram_business_account?: { id: string; username?: string; followers_count?: number };
}

export async function listAssets(graph: Graph): Promise<AssetList> {
  const accounts = await graph.all<{ id: string; name: string; currency: string; timezone_name: string; account_status: number }>(
    "me/adaccounts",
    { fields: "id,name,currency,timezone_name,account_status", limit: 100 },
    { max: 200 },
  );
  const pages = await graph.all<PageWithToken>(
    "me/accounts",
    { fields: "id,name,tasks,followers_count,fan_count,instagram_business_account{id,username,followers_count}", limit: 100 },
    { max: 200 },
  );
  return {
    adAccounts: accounts.map((a) => ({ id: a.id, name: a.name, currency: a.currency, timezone: a.timezone_name, status: a.account_status })),
    pages: pages.map((p) => ({
      id: p.id,
      name: p.name,
      followers: p.followers_count ?? p.fan_count ?? 0,
      tasks: p.tasks ?? [],
      instagram: p.instagram_business_account
        ? {
            id: p.instagram_business_account.id,
            username: p.instagram_business_account.username ?? "",
            followers: p.instagram_business_account.followers_count ?? 0,
          }
        : undefined,
    })),
  };
}

export interface SyncSelection {
  adAccountId?: string;
  pageId?: string;
  instagramId?: string;
  year: number;
}

type Action = { action_type: string; value: string };

interface InsightRow {
  ad_id?: string;
  ad_name?: string;
  adset_id?: string;
  adset_name?: string;
  campaign_id?: string;
  campaign_name?: string;
  objective?: string;
  date_start: string;
  spend?: string;
  impressions?: string;
  reach?: string;
  inline_link_clicks?: string;
  actions?: Action[];
  action_values?: Action[];
  video_play_actions?: Action[];
  video_p25_watched_actions?: Action[];
  age?: string;
  gender?: string;
  publisher_platform?: string;
  platform_position?: string;
}

const RESULT_TYPES: Record<ResultKind, string[]> = {
  purchase: ["omni_purchase", "purchase", "offsite_conversion.fb_pixel_purchase", "onsite_web_purchase"],
  lead: ["lead", "onsite_conversion.lead_grouped", "offsite_conversion.fb_pixel_lead", "onsite_conversion.lead"],
  messaging: ["onsite_conversion.messaging_conversation_started_7d", "onsite_conversion.total_messaging_connection"],
  link_click: ["link_click"],
};

const RESULT_LABEL: Record<ResultKind, string> = {
  purchase: "purchases",
  lead: "leads",
  messaging: "conversations started",
  link_click: "link clicks",
};

export function pickResultKind(rows: InsightRow[]): { kind: ResultKind; actionType: string } {
  const totals = new Map<string, number>();
  for (const r of rows) for (const a of r.actions ?? []) totals.set(a.action_type, (totals.get(a.action_type) ?? 0) + Number(a.value));
  for (const kind of ["purchase", "lead", "messaging"] as ResultKind[]) {
    for (const t of RESULT_TYPES[kind]) if ((totals.get(t) ?? 0) > 0) return { kind, actionType: t };
  }
  return { kind: "link_click", actionType: "link_click" };
}

const actionValue = (list: Action[] | undefined, type: string) => Number(list?.find((a) => a.action_type === type)?.value ?? 0);

async function insightsAsync(graph: Graph, accountId: string, params: Record<string, unknown>): Promise<InsightRow[]> {
  // Async report runs avoid timeouts on a year of daily ad-level rows.
  try {
    const run = await graph.request<{ report_run_id?: string }>("POST", `${accountId}/insights`, params as never);
    if (!run.report_run_id) throw new Error("No report_run_id");
    for (let i = 0; i < 90; i++) {
      const status = await graph.get<{ async_status: string; async_percent_completion: number }>(run.report_run_id, {
        fields: "async_status,async_percent_completion",
      });
      if (status.async_status === "Job Completed") break;
      if (status.async_status === "Job Failed" || status.async_status === "Job Skipped") throw new Error(`Report ${status.async_status}`);
      await new Promise((r) => setTimeout(r, Math.min(10_000, 1_000 + i * 500)));
    }
    return graph.all<InsightRow>(`${run.report_run_id}/insights`, { limit: 500 });
  } catch (error) {
    if (error instanceof GraphError && error.isAuth) throw error;
    return graph.all<InsightRow>(`${accountId}/insights`, { ...(params as object), limit: 500 } as never);
  }
}

function audienceLabel(t: Record<string, unknown> | undefined): string {
  if (!t) return "";
  const parts: string[] = [];
  if (t.age_min || t.age_max) parts.push(`${t.age_min ?? 18}–${t.age_max ?? "65+"}`);
  const custom = (t.custom_audiences as { name?: string }[] | undefined)?.map((a) => a.name).filter(Boolean);
  if (custom?.length) parts.push(custom.join(", "));
  const interests = ((t.flexible_spec as { interests?: { name: string }[] }[] | undefined) ?? [])
    .flatMap((f) => f.interests ?? [])
    .map((i) => i.name)
    .slice(0, 3);
  if (interests.length) parts.push(`interests: ${interests.join(", ")}`);
  const geo = t.geo_locations as { countries?: string[]; cities?: { name: string }[] } | undefined;
  if (geo?.cities?.length) parts.push(geo.cities.map((c) => c.name).join(", "));
  else if (geo?.countries?.length) parts.push(geo.countries.join(", "));
  return parts.join(" · ") || "Broad";
}

export async function syncDataset(graph: Graph, sel: SyncSelection, onProgress?: (step: string) => Promise<void> | void): Promise<Dataset> {
  const since = `${sel.year}-01-01`;
  const until = `${sel.year}-12-31`;
  const timeRange = { since, until };
  const notes: string[] = [];
  let currency: Currency = "USD";
  let tzOffsetHours = 0;
  let brandName = "Your brand";
  const accounts: Dataset["accounts"] = [];
  const campaigns: Campaign[] = [];
  const adSets: AdSet[] = [];
  const ads: Ad[] = [];
  const adDays: AdDay[] = [];
  const breakdowns: BreakdownRow[] = [];
  let resultKind: ResultKind = "link_click";
  let adsYearReach = 0;

  if (sel.adAccountId) {
    await onProgress?.("Reading ad account");
    const acct = await graph.get<{ id: string; name: string; currency: string; timezone_offset_hours_utc?: number }>(sel.adAccountId, {
      fields: "id,name,currency,timezone_offset_hours_utc",
    });
    currency = (["EUR", "USD", "GBP"].includes(acct.currency) ? acct.currency : "USD") as Currency;
    if (!["EUR", "USD", "GBP"].includes(acct.currency)) notes.push(`Ad account currency ${acct.currency} is shown with a $ sign.`);
    tzOffsetHours = acct.timezone_offset_hours_utc ?? 0;
    brandName = acct.name;
    accounts.push({ kind: "ad_account", id: acct.id, name: acct.name });

    await onProgress?.("Pulling daily ad results");
    const rows = await insightsAsync(graph, sel.adAccountId, {
      level: "ad",
      time_range: timeRange,
      time_increment: 1,
      fields:
        "ad_id,ad_name,adset_id,adset_name,campaign_id,campaign_name,objective,spend,impressions,reach,inline_link_clicks,actions,action_values,video_play_actions,video_p25_watched_actions",
      use_unified_attribution_setting: true,
    });
    const result = pickResultKind(rows);
    resultKind = result.kind;
    for (const r of rows) {
      if (!r.ad_id) continue;
      adDays.push({
        adId: r.ad_id,
        date: r.date_start,
        spend: Number(r.spend ?? 0),
        impressions: Number(r.impressions ?? 0),
        reach: Number(r.reach ?? 0),
        clicks: Number(r.inline_link_clicks ?? 0),
        results: actionValue(r.actions, result.actionType),
        value: actionValue(r.action_values, result.actionType),
        videoPlays: actionValue(r.video_play_actions, "video_view") || undefined,
        videoP25: actionValue(r.video_p25_watched_actions, "video_view") || undefined,
      });
    }

    const yearTotals = await graph.get<{ data?: { reach?: string }[] }>(`${sel.adAccountId}/insights`, { time_range: timeRange, fields: "reach" });
    adsYearReach = Number(yearTotals.data?.[0]?.reach ?? 0);

    await onProgress?.("Reading ads and creatives");
    const adIds = [...new Set(rows.map((r) => r.ad_id).filter(Boolean) as string[])];
    const adMeta = await graph.byIds<{
      id: string;
      name: string;
      adset_id: string;
      campaign_id: string;
      created_time: string;
      creative?: { body?: string; title?: string; thumbnail_url?: string; image_url?: string; call_to_action_type?: string; object_type?: string; video_id?: string };
    }>(adIds, "id,name,adset_id,campaign_id,created_time,creative{body,title,thumbnail_url,image_url,call_to_action_type,object_type,video_id}");
    for (const id of adIds) {
      const m = adMeta[id];
      const row = rows.find((r) => r.ad_id === id);
      if (!m && !row) continue;
      const c = m?.creative ?? {};
      ads.push({
        id,
        name: m?.name ?? row?.ad_name ?? id,
        adSetId: m?.adset_id ?? row?.adset_id ?? "",
        campaignId: m?.campaign_id ?? row?.campaign_id ?? "",
        createdTime: m?.created_time ?? since,
        creative: {
          body: c.body ?? "",
          title: c.title ?? "",
          cta: c.call_to_action_type ?? "",
          format: c.video_id || c.object_type === "VIDEO" ? "video" : "image",
          thumbnailUrl: c.thumbnail_url ?? c.image_url,
        },
      });
    }
    const setIds = [...new Set(ads.map((a) => a.adSetId).filter(Boolean))];
    const sets = await graph.byIds<{ id: string; name: string; campaign_id: string; optimization_goal?: string; targeting?: Record<string, unknown> }>(
      setIds,
      "id,name,campaign_id,optimization_goal,targeting",
    );
    for (const id of setIds) {
      const s = sets[id];
      adSets.push({ id, campaignId: s?.campaign_id ?? "", name: s?.name ?? id, audience: audienceLabel(s?.targeting), optimization: s?.optimization_goal ?? "" });
    }
    const campIds = [...new Set(ads.map((a) => a.campaignId).filter(Boolean))];
    const camps = await graph.byIds<{ id: string; name: string; objective?: string; status?: string }>(campIds, "id,name,objective,status");
    for (const id of campIds) {
      const c = camps[id];
      campaigns.push({ id, name: c?.name ?? id, objective: c?.objective ?? "", status: (c?.status as Campaign["status"]) ?? "ACTIVE" });
    }

    await onProgress?.("Reading audience breakdowns");
    for (const [dimension, bd] of [
      ["age_gender", "age,gender"],
      ["placement", "publisher_platform,platform_position"],
    ] as const) {
      const bRows = await graph.all<InsightRow>(`${sel.adAccountId}/insights`, {
        level: "adset",
        time_range: timeRange,
        breakdowns: bd,
        fields: "adset_id,spend,impressions,actions",
        limit: 500,
      });
      for (const r of bRows) {
        breakdowns.push({
          adSetId: r.adset_id ?? "",
          dimension,
          key: dimension === "age_gender" ? `${r.age}|${r.gender}` : `${r.publisher_platform}|${r.platform_position}`,
          spend: Number(r.spend ?? 0),
          impressions: Number(r.impressions ?? 0),
          results: actionValue(r.actions, result.actionType),
        });
      }
    }
    notes.push("Ad results use your account's attribution setting. Since iOS 14.5, some conversions are modelled or delayed by Meta.");
  }

  const posts: OrganicPost[] = [];
  const followers: Dataset["followers"] = { facebook: 0, instagram: 0, facebookStart: null, instagramStart: null };
  const shift = (iso: string) => new Date(new Date(iso).getTime() + tzOffsetHours * 3_600_000).toISOString();

  if (sel.pageId) {
    await onProgress?.("Reading Facebook Page posts");
    const pages = await graph.all<PageWithToken>("me/accounts", { fields: "id,name,access_token,followers_count,fan_count", limit: 100 });
    const page = pages.find((p) => p.id === sel.pageId);
    if (!page?.access_token) throw new Error("No access to that Page. Make sure it was selected when you logged in.");
    if (!sel.adAccountId) brandName = page.name;
    accounts.push({ kind: "page", id: page.id, name: page.name });
    followers.facebook = page.followers_count ?? page.fan_count ?? 0;
    const pageToken = page.access_token;
    const raw = await graph.all<{
      id: string;
      message?: string;
      created_time: string;
      permalink_url?: string;
      full_picture?: string;
      status_type?: string;
      shares?: { count: number };
      reactions?: { summary?: { total_count: number } };
      comments?: { summary?: { total_count: number } };
    }>(
      `${page.id}/posts`,
      {
        fields: "id,message,created_time,permalink_url,full_picture,status_type,shares,reactions.summary(total_count).limit(0),comments.summary(total_count).limit(0)",
        since,
        until: `${sel.year + 1}-01-01`,
        limit: 100,
      },
      { token: pageToken, max: 1500 },
    );
    const insights = await graph
      .byIds<{ insights?: { data?: { name: string; values?: { value: number }[] }[] } }>(
        raw.map((p) => p.id),
        "insights.metric(post_media_view,post_total_media_view_unique)",
        pageToken,
        25,
      )
      .catch(() => ({}) as Record<string, { insights?: { data?: { name: string; values?: { value: number }[] }[] } }>);
    for (const p of raw) {
      const ins = insights[p.id]?.insights?.data ?? [];
      const metric = (n: string) => Number(ins.find((m) => m.name === n)?.values?.[0]?.value ?? 0);
      const type = p.status_type?.includes("video") ? "video" : p.status_type === "shared_story" ? "link" : p.full_picture ? "photo" : "text";
      posts.push({
        id: p.id,
        platform: "facebook",
        type,
        createdTime: shift(p.created_time),
        caption: p.message ?? "",
        permalink: p.permalink_url,
        imageUrl: p.full_picture,
        topic: inferTopic(p.message ?? ""),
        views: metric("post_media_view"),
        reach: metric("post_total_media_view_unique"),
        likes: p.reactions?.summary?.total_count ?? 0,
        comments: p.comments?.summary?.total_count ?? 0,
        shares: p.shares?.count ?? 0,
        saves: 0,
      });
    }
    try {
      const start = await graph.get<{ data?: { values?: { value: number }[] }[] }>(
        `${page.id}/insights`,
        { metric: "page_follows", period: "day", since, until: `${sel.year}-01-03` },
        pageToken,
      );
      const v = start.data?.[0]?.values?.[0]?.value;
      followers.facebookStart = typeof v === "number" ? v : null;
    } catch {
      followers.facebookStart = null;
    }
    notes.push("Facebook Page Insights leave out Reels interactions and only cover Pages with 100+ likes.");
  }

  if (sel.instagramId) {
    await onProgress?.("Reading Instagram posts");
    const ig = await graph.get<{ id: string; username: string; followers_count?: number }>(sel.instagramId, { fields: "id,username,followers_count" });
    accounts.push({ kind: "instagram", id: ig.id, name: `@${ig.username}` });
    followers.instagram = ig.followers_count ?? 0;
    const startTs = Date.parse(`${since}T00:00:00Z`);
    const endTs = Date.parse(`${sel.year + 1}-01-01T00:00:00Z`);
    const media = (
      await graph.all<{
        id: string;
        caption?: string;
        media_type: string;
        media_product_type?: string;
        timestamp: string;
        permalink?: string;
        thumbnail_url?: string;
        media_url?: string;
        like_count?: number;
        comments_count?: number;
      }>(
        `${ig.id}/media`,
        { fields: "id,caption,media_type,media_product_type,timestamp,permalink,thumbnail_url,media_url,like_count,comments_count", limit: 100 },
        { max: 2000, stop: (m) => Date.parse(m.timestamp) < startTs },
      )
    ).filter((m) => Date.parse(m.timestamp) < endTs);
    const insightFor = async (id: string) => {
      try {
        const r = await graph.get<{ data?: { name: string; values?: { value: number }[]; total_value?: { value: number } }[] }>(`${id}/insights`, {
          metric: "views,reach,saved,shares",
        });
        const get = (n: string) => {
          const m = r.data?.find((x) => x.name === n);
          return Number(m?.values?.[0]?.value ?? m?.total_value?.value ?? 0);
        };
        return { views: get("views"), reach: get("reach"), saves: get("saved"), shares: get("shares") };
      } catch {
        return { views: 0, reach: 0, saves: 0, shares: 0 };
      }
    };
    for (const m of media) {
      const ins = await insightFor(m.id);
      const type = m.media_product_type === "REELS" ? "reel" : m.media_type === "CAROUSEL_ALBUM" ? "carousel" : m.media_type === "VIDEO" ? "video" : "photo";
      posts.push({
        id: m.id,
        platform: "instagram",
        type,
        createdTime: shift(m.timestamp),
        caption: m.caption ?? "",
        permalink: m.permalink,
        imageUrl: m.thumbnail_url ?? m.media_url,
        topic: inferTopic(m.caption ?? ""),
        likes: m.like_count ?? 0,
        comments: m.comments_count ?? 0,
        ...ins,
      });
    }
    notes.push("Instagram keeps about 30 days of follower history, so follower growth for the year is not shown.");
  }

  posts.sort((a, b) => a.createdTime.localeCompare(b.createdTime));
  return {
    source: "meta",
    brand: {
      id: "live",
      name: brandName,
      handle: accounts.find((a) => a.kind === "instagram")?.name ?? "",
      category: "",
      city: "",
      currency,
      resultKind,
      resultLabel: RESULT_LABEL[resultKind],
      accent: "#E8743B",
      emoji: "✨",
    },
    year: sel.year,
    accounts,
    campaigns,
    adSets,
    ads,
    adDays,
    breakdowns,
    posts,
    adsYearReach,
    followers,
    notes,
  };
}

// Rough keyword topics for live posts. With AI_MODE=live the recap can relabel them.
export function inferTopic(caption: string): string {
  const c = caption.toLowerCase();
  if (/% off|sale|discount|promo|code |free shipping|giveaway/.test(c)) return "Promos";
  if (/how to|tips?\b|step|routine|guide|save this/.test(c)) return "Tips & how-tos";
  if (/behind the scenes|bts|team|meet |our founder|making of/.test(c)) return "Behind the scenes";
  if (/review|customer|thank you|testimonial|results/.test(c)) return "Customers & results";
  if (/new|launch|introducing|back in stock|just dropped/.test(c)) return "Product news";
  if (/hours|closed|open |reminder|timetable|schedule/.test(c)) return "Notices";
  return "Other";
}
