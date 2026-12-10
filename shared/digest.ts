// Pure-code year digest. Every number on every screen comes from here; the AI
// layer only writes words around these numbers and never invents figures.
import type { CreativeArt, Dataset, OrganicPost } from "./types.ts";

export type HookType = "pov" | "scarcity" | "social_proof" | "question" | "number" | "offer" | "statement";

export const HOOK_LABELS: Record<HookType, string> = {
  pov: "POV / first-person",
  scarcity: "Scarcity & deadlines",
  social_proof: "Social proof",
  question: "Opens with a question",
  number: "Number-led",
  offer: "Offer-led",
  statement: "Plain statement",
};

export const STYLE_LABELS: Record<string, string> = {
  ugc: "UGC / phone-shot",
  split: "Before/after & split",
  center: "Product hero",
  type: "Text-only",
  unknown: "Not classified",
};

export interface AdSummary {
  id: string;
  name: string;
  campaign: string;
  adSet: string;
  audience: string;
  format: string;
  style: string;
  body: string;
  title: string;
  hook: string;
  hookType: HookType;
  art?: CreativeArt;
  thumbnailUrl?: string;
  spend: number;
  results: number;
  cpr: number | null;
  ctr: number;
  value: number;
  roas: number | null;
  impressions: number;
  days: number;
  hookRate: number | null; // 25% video views / plays
  wasted: number;
}

export interface Slice {
  key: string;
  label: string;
  spend: number;
  results: number;
  cpr: number | null;
  share: number;
}

export interface PostSummary {
  id: string;
  platform: "facebook" | "instagram";
  type: string;
  caption: string;
  topic: string;
  createdTime: string;
  reach: number;
  views: number;
  engagements: number;
  engagementRate: number;
  likes: number;
  comments: number;
  shares: number;
  saves: number;
  art?: CreativeArt;
  imageUrl?: string;
  permalink?: string;
  boosted?: boolean;
}

export interface PlatformTotals {
  posts: number;
  reach: number;
  views: number;
  engagements: number;
  engagementRate: number;
  followersStart: number | null;
  followers: number;
  growth: number | null;
}

export interface Digest {
  version: 1;
  source: Dataset["source"];
  year: number;
  brand: Dataset["brand"];
  notes: string[];
  ads: {
    has: boolean;
    spend: number;
    impressions: number;
    reach: number;
    clicks: number;
    results: number;
    value: number;
    roas: number | null;
    cpr: number | null;
    cpm: number;
    ctr: number;
    adCount: number;
    campaignCount: number;
    perWeek: number;
    monthly: { month: number; spend: number; results: number; cpr: number | null; value: number }[];
    bestMonth: number | null;
    worstMonth: number | null;
    topAds: AdSummary[];
    wasters: AdSummary[];
    wastedTotal: number;
    formats: Slice[];
    styles: Slice[];
    hooks: Slice[];
    ageGender: Slice[];
    ages: Slice[];
    placements: Slice[];
    adSets: (Slice & { audience: string; campaign: string })[];
    campaigns: (Slice & { objective: string; value: number; roas: number | null })[];
  };
  organic: {
    has: boolean;
    facebook: PlatformTotals;
    instagram: PlatformTotals;
    topPosts: { facebook: PostSummary[]; instagram: PostSummary[] };
    topics: { topic: string; posts: number; avgReach: number; avgEngagements: number; lift: number }[];
    types: { platform: string; type: string; posts: number; avgReach: number; avgEngagements: number }[];
    habits: {
      grid: number[][]; // [weekday 0-6][band 0-5] average engagements per post
      counts: number[][]; // posts per cell
      bands: string[];
      mostUsedDay: number;
      mostUsedBand: number;
      bestDay: number;
      bestBand: number;
      postsPerWeek: number;
      weeksActive: number;
      longestGapDays: number;
      busiestMonth: number;
      quietestMonth: number;
      monthly: number[];
    };
  };
  cross: {
    paidViews: number;
    organicViews: number;
    paidShare: number;
    organicValue: number; // organic views priced at the year's paid CPM
    boosted: { caption: string; spend: number; reach: number; engagementRate: number; organicAvgRate: number }[];
    boostCandidates: PostSummary[];
    paidCostPerEngagement: number | null;
  };
}

const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);

export function classifyHook(body: string): { hook: string; type: HookType } {
  const first = (body.split(/(?<=[.!?])\s+|\n/)[0] ?? body).trim();
  const text = first.toLowerCase();
  let type: HookType = "statement";
  if (/^pov\b|^pov:/i.test(first)) type = "pov";
  else if (/\bonly\b|\blast\b|then we stop|\bspots?\b|\bends\b|limited|sells out|once a year|only sale/.test(body.toLowerCase())) type = "scarcity";
  else if (/review|regulars|asked what|reaction|nurse|says it all|\bfive-star/.test(text)) type = "social_proof";
  else if (first.includes("?")) type = "question";
  else if (/^\d|\b\d[\d,]*\b/.test(first)) type = "number";
  else if (/free|% off|on us|discount|risk-free|sale/.test(text)) type = "offer";
  return { hook: first, type };
}

function slices(map: Map<string, { spend: number; results: number }>, label: (key: string) => string, totalSpend: number): Slice[] {
  return [...map.entries()]
    .map(([key, v]) => ({
      key,
      label: label(key),
      spend: v.spend,
      results: v.results,
      cpr: v.results > 0 ? v.spend / v.results : null,
      share: totalSpend > 0 ? v.spend / totalSpend : 0,
    }))
    .sort((a, b) => b.spend - a.spend);
}

function add(map: Map<string, { spend: number; results: number }>, key: string, spend: number, results: number) {
  const cur = map.get(key) ?? { spend: 0, results: 0 };
  cur.spend += spend;
  cur.results += results;
  map.set(key, cur);
}

const PLACEMENT_LABELS: Record<string, string> = {
  "instagram|instagram_reels": "Instagram Reels",
  "instagram|feed": "Instagram Feed",
  "instagram|instagram_stories": "Instagram Stories",
  "instagram|instagram_explore": "Instagram Explore",
  "facebook|feed": "Facebook Feed",
  "facebook|facebook_reels": "Facebook Reels",
  "facebook|marketplace": "Facebook Marketplace",
  "facebook|story": "Facebook Stories",
  "facebook|video_feeds": "Facebook Video Feeds",
  "audience_network|an_classic": "Audience Network",
  "messenger|messenger_inbox": "Messenger",
};

export function placementLabel(key: string) {
  if (PLACEMENT_LABELS[key]) return PLACEMENT_LABELS[key]!;
  const [platform, position] = key.split("|");
  const nice = (v?: string) => (v ?? "").replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
  return `${nice(platform)} ${nice(position)}`.trim();
}

export function computeDigest(data: Dataset): Digest {
  const adById = new Map(data.ads.map((a) => [a.id, a]));
  const setById = new Map(data.adSets.map((s) => [s.id, s]));
  const campaignById = new Map(data.campaigns.map((c) => [c.id, c]));

  // ---- Ads ----
  const perAd = new Map<string, { spend: number; results: number; clicks: number; impressions: number; value: number; days: number; plays: number; p25: number }>();
  const monthly = Array.from({ length: 12 }, (_, i) => ({ month: i + 1, spend: 0, results: 0, cpr: null as number | null, value: 0 }));
  for (const d of data.adDays) {
    const cur = perAd.get(d.adId) ?? { spend: 0, results: 0, clicks: 0, impressions: 0, value: 0, days: 0, plays: 0, p25: 0 };
    cur.spend += d.spend;
    cur.results += d.results;
    cur.clicks += d.clicks;
    cur.impressions += d.impressions;
    cur.value += d.value;
    cur.days += d.spend > 0 ? 1 : 0;
    cur.plays += d.videoPlays ?? 0;
    cur.p25 += d.videoP25 ?? 0;
    perAd.set(d.adId, cur);
    const m = Number(d.date.slice(5, 7)) - 1;
    const row = monthly[m];
    if (row) {
      row.spend += d.spend;
      row.results += d.results;
      row.value += d.value;
    }
  }
  for (const m of monthly) m.cpr = m.results > 0 ? m.spend / m.results : null;

  const spend = sum([...perAd.values()].map((v) => v.spend));
  const results = sum([...perAd.values()].map((v) => v.results));
  const clicks = sum([...perAd.values()].map((v) => v.clicks));
  const impressions = sum([...perAd.values()].map((v) => v.impressions));
  const value = sum([...perAd.values()].map((v) => v.value));
  const cpr = results > 0 ? spend / results : null;

  const summaries: AdSummary[] = [...perAd.entries()]
    .map(([id, v]) => {
      const ad = adById.get(id);
      const set = ad ? setById.get(ad.adSetId) : undefined;
      const campaign = ad ? campaignById.get(ad.campaignId) : undefined;
      const { hook, type } = classifyHook(ad?.creative.body ?? "");
      const adCpr = v.results > 0 ? v.spend / v.results : null;
      const wasted = cpr ? Math.max(0, v.spend - v.results * cpr) : 0;
      return {
        id,
        name: ad?.name ?? id,
        campaign: campaign?.name ?? "",
        adSet: set?.name ?? "",
        audience: set?.audience ?? "",
        format: ad?.creative.format ?? "image",
        style: ad?.creative.art?.layout ?? "unknown",
        body: ad?.creative.body ?? "",
        title: ad?.creative.title ?? "",
        hook,
        hookType: type,
        art: ad?.creative.art,
        thumbnailUrl: ad?.creative.thumbnailUrl,
        spend: v.spend,
        results: v.results,
        cpr: adCpr,
        ctr: v.impressions ? v.clicks / v.impressions : 0,
        value: v.value,
        roas: v.value > 0 && v.spend > 0 ? v.value / v.spend : null,
        impressions: v.impressions,
        days: v.days,
        hookRate: v.plays > 0 ? v.p25 / v.plays : null,
        wasted,
      };
    })
    .filter((a) => a.spend > 0);

  const minSpend = spend * 0.01;
  const topAds = summaries
    .filter((a) => a.spend >= minSpend && a.cpr !== null && cpr !== null && a.cpr <= cpr)
    .sort((a, b) => (a.cpr ?? Infinity) - (b.cpr ?? Infinity))
    .slice(0, 5);
  const topIds = new Set(topAds.map((a) => a.id));
  const wasters = summaries
    .filter((a) => !topIds.has(a.id) && a.spend >= minSpend && (a.cpr === null || (cpr !== null && a.cpr > cpr * 1.35)))
    .sort((a, b) => b.wasted - a.wasted)
    .slice(0, 5);

  const formatMap = new Map<string, { spend: number; results: number }>();
  const styleMap = new Map<string, { spend: number; results: number }>();
  const hookMap = new Map<string, { spend: number; results: number }>();
  for (const a of summaries) {
    add(formatMap, a.format, a.spend, a.results);
    add(styleMap, a.style, a.spend, a.results);
    add(hookMap, a.hookType, a.spend, a.results);
  }

  const agMap = new Map<string, { spend: number; results: number }>();
  const ageMap = new Map<string, { spend: number; results: number }>();
  const plMap = new Map<string, { spend: number; results: number }>();
  for (const b of data.breakdowns) {
    if (b.dimension === "age_gender") {
      add(agMap, b.key, b.spend, b.results);
      add(ageMap, b.key.split("|")[0] ?? b.key, b.spend, b.results);
    } else add(plMap, b.key, b.spend, b.results);
  }

  const setMap = new Map<string, { spend: number; results: number }>();
  const campMap = new Map<string, { spend: number; results: number; value: number }>();
  for (const a of summaries) {
    const ad = adById.get(a.id);
    if (!ad) continue;
    add(setMap, ad.adSetId, a.spend, a.results);
    const c = campMap.get(ad.campaignId) ?? { spend: 0, results: 0, value: 0 };
    c.spend += a.spend;
    c.results += a.results;
    c.value += a.value;
    campMap.set(ad.campaignId, c);
  }

  const monthsWithSpend = monthly.filter((m) => m.spend >= spend * 0.02 && m.cpr !== null);
  const bestMonth = monthsWithSpend.length ? monthsWithSpend.reduce((a, b) => ((a.cpr ?? 0) <= (b.cpr ?? 0) ? a : b)).month : null;
  const worstMonth = monthsWithSpend.length ? monthsWithSpend.reduce((a, b) => ((a.cpr ?? 0) >= (b.cpr ?? 0) ? a : b)).month : null;

  // ---- Organic ----
  const fbPosts = data.posts.filter((p) => p.platform === "facebook");
  const igPosts = data.posts.filter((p) => p.platform === "instagram");
  const engagements = (p: OrganicPost) => p.likes + p.comments + p.shares + p.saves;
  const toSummary = (p: OrganicPost): PostSummary => ({
    id: p.id,
    platform: p.platform,
    type: p.type,
    caption: p.caption,
    topic: p.topic,
    createdTime: p.createdTime,
    reach: p.reach,
    views: p.views,
    engagements: engagements(p),
    engagementRate: p.reach ? engagements(p) / p.reach : 0,
    likes: p.likes,
    comments: p.comments,
    shares: p.shares,
    saves: p.saves,
    art: p.art,
    imageUrl: p.imageUrl,
    permalink: p.permalink,
    boosted: p.boosted,
  });
  const totals = (posts: OrganicPost[], start: number | null, end: number): PlatformTotals => {
    const reach = sum(posts.map((p) => p.reach));
    const eng = sum(posts.map(engagements));
    return {
      posts: posts.length,
      reach,
      views: sum(posts.map((p) => p.views)),
      engagements: eng,
      engagementRate: reach ? eng / reach : 0,
      followersStart: start,
      followers: end,
      growth: start ? (end - start) / start : null,
    };
  };
  const uniqueCaptions = (posts: OrganicPost[]) => {
    const seen = new Set<string>();
    return posts.filter((p) => (seen.has(p.caption) ? false : (seen.add(p.caption), true)));
  };
  const topBy = (posts: OrganicPost[]) =>
    uniqueCaptions([...posts].filter((p) => !p.boosted).sort((a, b) => engagements(b) - engagements(a)))
      .slice(0, 3)
      .map(toSummary);

  const organicPosts = data.posts;
  const avgEng = organicPosts.length ? sum(organicPosts.map(engagements)) / organicPosts.length : 0;
  const topicMap = new Map<string, OrganicPost[]>();
  for (const p of organicPosts) topicMap.set(p.topic, [...(topicMap.get(p.topic) ?? []), p]);
  const topics = [...topicMap.entries()]
    .map(([topic, ps]) => {
      const avg = sum(ps.map(engagements)) / ps.length;
      return { topic, posts: ps.length, avgReach: sum(ps.map((p) => p.reach)) / ps.length, avgEngagements: avg, lift: avgEng ? avg / avgEng : 1 };
    })
    .sort((a, b) => b.lift - a.lift);
  const typeMap = new Map<string, OrganicPost[]>();
  for (const p of organicPosts) typeMap.set(`${p.platform}|${p.type}`, [...(typeMap.get(`${p.platform}|${p.type}`) ?? []), p]);
  const types = [...typeMap.entries()]
    .map(([key, ps]) => ({
      platform: key.split("|")[0]!,
      type: key.split("|")[1]!,
      posts: ps.length,
      avgReach: sum(ps.map((p) => p.reach)) / ps.length,
      avgEngagements: sum(ps.map(engagements)) / ps.length,
    }))
    .sort((a, b) => b.avgEngagements - a.avgEngagements);

  const bands = ["Night", "Early", "Morning", "Midday", "Evening", "Late"];
  const bandOf = (h: number) => (h < 5 ? 0 : h < 8 ? 1 : h < 11 ? 2 : h < 15 ? 3 : h < 20 ? 4 : 5);
  const grid = Array.from({ length: 7 }, () => Array(6).fill(0) as number[]);
  const counts = Array.from({ length: 7 }, () => Array(6).fill(0) as number[]);
  const monthlyPosts = Array(12).fill(0) as number[];
  const weeks = new Set<number>();
  const times: number[] = [];
  for (const p of organicPosts) {
    const d = new Date(p.createdTime);
    const day = d.getUTCDay();
    const band = bandOf(d.getUTCHours());
    grid[day]![band]! += engagements(p);
    counts[day]![band]! += 1;
    monthlyPosts[d.getUTCMonth()]! += 1;
    weeks.add(Math.floor((d.getTime() - Date.UTC(data.year, 0, 1)) / (7 * 86_400_000)));
    times.push(d.getTime());
  }
  let mostUsed = [0, 0];
  let best = [0, 0];
  let bestAvg = -1;
  for (let day = 0; day < 7; day++)
    for (let band = 0; band < 6; band++) {
      const c = counts[day]![band]!;
      if (c > counts[mostUsed[0]!]![mostUsed[1]!]!) mostUsed = [day, band];
      if (c > 0) grid[day]![band] = grid[day]![band]! / c;
      if (c >= 3 && grid[day]![band]! > bestAvg) {
        bestAvg = grid[day]![band]!;
        best = [day, band];
      }
    }
  times.sort((a, b) => a - b);
  let longestGap = 0;
  for (let i = 1; i < times.length; i++) longestGap = Math.max(longestGap, (times[i]! - times[i - 1]!) / 86_400_000);
  const busiestMonth = monthlyPosts.indexOf(Math.max(...monthlyPosts)) + 1;
  const quietestMonth = monthlyPosts.indexOf(Math.min(...monthlyPosts)) + 1;

  // ---- Cross ----
  const paidViews = impressions;
  const organicViews = sum(organicPosts.map((p) => p.views));
  const cpm = impressions ? (spend / impressions) * 1000 : 0;
  const nonBoosted = organicPosts.filter((p) => !p.boosted);
  const organicAvgRate = nonBoosted.length
    ? sum(nonBoosted.map(engagements)) / Math.max(1, sum(nonBoosted.map((p) => p.reach)))
    : 0;
  const boosted = organicPosts
    .filter((p) => p.boosted)
    .map((p) => {
      const ad = summaries.find((a) => a.body === p.caption);
      return {
        caption: p.caption,
        spend: ad?.spend ?? 0,
        reach: (ad?.impressions ?? 0) + p.reach,
        engagementRate: p.reach ? engagements(p) / p.reach : 0,
        organicAvgRate,
      };
    });
  const boostCandidates = uniqueCaptions(
    [...nonBoosted].filter((p) => p.reach > 0).sort((a, b) => engagements(b) / b.reach - engagements(a) / a.reach),
  )
    .filter((p) => p.reach >= (organicPosts.length ? sum(organicPosts.map((x) => x.reach)) / organicPosts.length : 0))
    .slice(0, 3)
    .map(toSummary);

  const weeksInYear = 52;
  return {
    version: 1,
    source: data.source,
    year: data.year,
    brand: data.brand,
    notes: data.notes,
    ads: {
      has: spend > 0,
      spend,
      impressions,
      reach: data.adsYearReach,
      clicks,
      results,
      value,
      roas: value > 0 && spend > 0 ? value / spend : null,
      cpr,
      cpm,
      ctr: impressions ? clicks / impressions : 0,
      adCount: summaries.length,
      campaignCount: campMap.size,
      perWeek: results / weeksInYear,
      monthly,
      bestMonth,
      worstMonth,
      topAds,
      wasters,
      wastedTotal: sum(wasters.map((w) => w.wasted)),
      formats: slices(formatMap, (k) => k.charAt(0).toUpperCase() + k.slice(1), spend),
      styles: slices(styleMap, (k) => STYLE_LABELS[k] ?? k, spend),
      hooks: slices(hookMap, (k) => HOOK_LABELS[k as HookType] ?? k, spend),
      ageGender: slices(agMap, (k) => k.replace("|", " · "), spend),
      ages: slices(ageMap, (k) => k, spend).sort((a, b) => a.key.localeCompare(b.key)),
      placements: slices(plMap, placementLabel, spend),
      adSets: slices(setMap, (k) => setById.get(k)?.name ?? k, spend).map((s) => ({
        ...s,
        audience: setById.get(s.key)?.audience ?? "",
        campaign: campaignById.get(setById.get(s.key)?.campaignId ?? "")?.name ?? "",
      })),
      campaigns: [...campMap.entries()]
        .map(([key, v]) => ({
          key,
          label: campaignById.get(key)?.name ?? key,
          objective: campaignById.get(key)?.objective ?? "",
          spend: v.spend,
          results: v.results,
          cpr: v.results ? v.spend / v.results : null,
          share: spend ? v.spend / spend : 0,
          value: v.value,
          roas: v.value > 0 ? v.value / v.spend : null,
        }))
        .sort((a, b) => b.spend - a.spend),
    },
    organic: {
      has: organicPosts.length > 0,
      facebook: totals(fbPosts, data.followers.facebookStart, data.followers.facebook),
      instagram: totals(igPosts, data.followers.instagramStart, data.followers.instagram),
      topPosts: { facebook: topBy(fbPosts), instagram: topBy(igPosts) },
      topics,
      types,
      habits: {
        grid,
        counts,
        bands,
        mostUsedDay: mostUsed[0]!,
        mostUsedBand: mostUsed[1]!,
        bestDay: best[0]!,
        bestBand: best[1]!,
        postsPerWeek: organicPosts.length / weeksInYear,
        weeksActive: weeks.size,
        longestGapDays: Math.round(longestGap),
        busiestMonth,
        quietestMonth,
        monthly: monthlyPosts,
      },
    },
    cross: {
      paidViews,
      organicViews,
      paidShare: paidViews + organicViews ? paidViews / (paidViews + organicViews) : 0,
      organicValue: (organicViews / 1000) * cpm,
      boosted,
      boostCandidates,
      paidCostPerEngagement: clicks ? spend / clicks : null,
    },
  };
}
