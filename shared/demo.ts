import { DEMO_BRANDS, type BrandSpec } from "./demo-brands.ts";
import { rng } from "./rng.ts";
import type { Ad, AdDay, AdSet, BreakdownRow, Campaign, CreativeArt, Dataset, OrganicPost } from "./types.ts";

export const DEMO_YEAR = 2026;
export const DEMO_IDS = DEMO_BRANDS.map((b) => b.id);

const DAY = 86_400_000;
const AGES = ["18-24", "25-34", "35-44", "45-54", "55-64", "65+"] as const;
const GENDERS = ["female", "male"] as const;
const PLACEMENTS = [
  { key: "instagram|instagram_reels", base: 0.22, eff: 1.25, kind: "reels" },
  { key: "instagram|feed", base: 0.22, eff: 1.05, kind: "" },
  { key: "instagram|instagram_stories", base: 0.14, eff: 0.95, kind: "" },
  { key: "facebook|feed", base: 0.25, eff: 1.0, kind: "" },
  { key: "facebook|facebook_reels", base: 0.07, eff: 0.9, kind: "reels" },
  { key: "facebook|marketplace", base: 0.04, eff: 0.6, kind: "" },
  { key: "audience_network|an_classic", base: 0.06, eff: 0.2, kind: "an" },
] as const;

function iso(ts: number) {
  return new Date(ts).toISOString().slice(0, 10);
}

function dayTs(year: number, mmdd: string) {
  const [m, d] = mmdd.split("-").map(Number);
  return Date.UTC(year, (m ?? 1) - 1, d ?? 1);
}

function ranges(year: number, start: string, end: string): [number, number][] {
  const s = dayTs(year, start);
  const e = dayTs(year, end);
  if (e >= s) return [[s, e]];
  return [
    [Date.UTC(year, 0, 1), e],
    [s, Date.UTC(year, 11, 31)],
  ];
}

function slug(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40);
}

const cache = new Map<string, Dataset>();

export function demoBrandList() {
  return DEMO_BRANDS.map((b) => ({
    id: b.id,
    name: b.name,
    category: b.category,
    city: b.city,
    accent: b.accent,
    emoji: b.emoji,
    handle: b.handle,
  }));
}

export function generateDemo(id: string): Dataset | null {
  const cached = cache.get(id);
  if (cached) return cached;
  const spec = DEMO_BRANDS.find((b) => b.id === id);
  if (!spec) return null;
  const data = build(spec);
  cache.set(id, data);
  return data;
}

function build(spec: BrandSpec): Dataset {
  const r = rng(spec.seed);
  const year = DEMO_YEAR;
  const campaigns: Campaign[] = [];
  const adSets: AdSet[] = [];
  const ads: Ad[] = [];
  const adDays: AdDay[] = [];
  const breakdowns: BreakdownRow[] = [];
  let artIndex = 0;
  const nextArt = (layout: CreativeArt["layout"], label: string): CreativeArt => {
    const palette = spec.palette[artIndex % spec.palette.length]!;
    const motif = spec.motifs[(artIndex * 3 + 1) % spec.motifs.length]!;
    artIndex++;
    return { palette, motif, layout, label };
  };

  spec.campaigns.forEach((c, ci) => {
    const campaignId = `${spec.id}_c${ci + 1}`;
    campaigns.push({ id: campaignId, name: c.name, objective: c.objective, status: c.status });
    const spans = ranges(year, c.start, c.end);
    const setWeights = c.adSets.map((s) => 1 / Math.pow(s.cpr, 0.6));
    const setWeightSum = setWeights.reduce((a, b) => a + b, 0);

    c.adSets.forEach((s, si) => {
      const adSetId = `${campaignId}_s${si + 1}`;
      adSets.push({ id: adSetId, campaignId, name: s.name, audience: s.audience, optimization: optimizationFor(spec) });
      const setTotals = { spend: 0, impressions: 0, results: 0 };
      const adIds = s.ads.map((a, ai) => `${adSetId}_a${ai + 1}_${slug(a.label)}`);
      s.ads.forEach((a, ai) => {
        ads.push({
          id: adIds[ai]!,
          adSetId,
          campaignId,
          name: a.name,
          createdTime: new Date(spans[0]![0] + (a.startShift ?? 0) * DAY - 3 * DAY).toISOString(),
          creative: { body: a.body, title: a.title, cta: a.cta, format: a.format, art: nextArt(a.layout, a.label) },
        });
      });

      for (const [from, to] of spans) {
        for (let t = from; t <= to; t += DAY) {
          const date = new Date(t);
          const month = date.getUTCMonth();
          const active = s.ads
            .map((a, ai) => ({ a, ai }))
            .filter(({ a }) => {
              const start = spans[0]![0] + (a.startShift ?? 0) * DAY;
              if (t < start) return false;
              if (a.stopAfter !== undefined && t > start + a.stopAfter * DAY) return false;
              return true;
            });
          if (!active.length) continue;
          const weights = active.map(({ a }) => 1 / Math.pow(a.q, 1.1));
          const weightSum = weights.reduce((x, y) => x + y, 0);
          const setBudget = c.daily * (setWeights[si]! / setWeightSum) * spec.season[month]! * r.noise(0.3);
          active.forEach(({ a, ai }, k) => {
            const spend = Math.max(0, setBudget * (weights[k]! / weightSum));
            if (spend < 0.05) return;
            const q4 = month >= 9 ? 1.18 : 1;
            const cpm = spec.baseCpm * s.cpm * q4 * r.noise(0.2);
            const impressions = Math.round((spend / cpm) * 1000);
            const reach = Math.round(impressions / r.range(1.05, 1.3));
            const clicks = Math.round(impressions * a.ctr * r.noise(0.3));
            const cpr = spec.baseCpr * s.cpr * a.q * spec.efficiency[month]! * r.noise(0.25);
            const expected = spend / cpr;
            const results = Math.floor(expected) + (r.chance(expected - Math.floor(expected)) ? 1 : 0);
            const value = spec.aov ? Math.round(results * spec.aov * r.noise(0.2) * 100) / 100 : 0;
            const row: AdDay = {
              adId: adIds[ai]!,
              date: iso(t),
              spend: Math.round(spend * 100) / 100,
              impressions,
              reach,
              clicks,
              results,
              value,
            };
            if (a.format === "video" || a.format === "reel") {
              const plays = Math.round(impressions * r.range(0.28, 0.42));
              row.videoPlays = plays;
              row.videoP25 = Math.round(plays * Math.min(0.75, 0.38 / a.q) * r.noise(0.15));
            }
            adDays.push(row);
            setTotals.spend += row.spend;
            setTotals.impressions += impressions;
            setTotals.results += results;
          });
        }
      }

      // Year breakdowns for this ad set: age x gender and placement.
      const core = coreAges(spec.id);
      const ag = AGES.flatMap((age) =>
        GENDERS.map((g) => {
          const young = age === "18-24" || age === "25-34";
          const old = age === "45-54" || age === "55-64" || age === "65+";
          let w = age === "65+" ? 0.35 : age === "55-64" ? 0.6 : 1;
          if (young) w *= s.skew.young ?? 1;
          if (old) w *= s.skew.old ?? 1;
          if (g === "female") w *= s.skew.female ?? 1;
          let eff = core.includes(age) ? 1.3 : age === "65+" ? 0.4 : age === "18-24" ? 0.7 : 0.8;
          if (spec.id !== "ironclad" && g === "female") eff *= 1.15;
          return { key: `${age}|${g}`, w: w * r.noise(0.15), eff: eff * r.noise(0.15) };
        }),
      );
      pushSplit(breakdowns, adSetId, "age_gender", ag, setTotals);
      const pl = PLACEMENTS.map((p) => {
        let w = p.base;
        if (p.kind === "reels") w *= s.skew.reels ?? 1;
        if (p.kind === "an") w *= s.skew.an ?? 1;
        return { key: p.key, w: w * r.noise(0.15), eff: p.eff * r.noise(0.12) };
      });
      pushSplit(breakdowns, adSetId, "placement", pl, setTotals);
    });
  });

  const posts = organic(spec, r, year, nextArt);
  const impressions = adDays.reduce((sum, d) => sum + d.impressions, 0);

  return {
    source: "demo",
    brand: {
      id: spec.id,
      name: spec.name,
      handle: spec.handle,
      category: spec.category,
      city: spec.city,
      currency: spec.currency,
      resultKind: spec.resultKind,
      resultLabel: spec.resultLabel,
      accent: spec.accent,
      emoji: spec.emoji,
    },
    year,
    accounts: [
      { kind: "ad_account", id: `act_demo_${spec.seed}`, name: `${spec.name} Ads` },
      { kind: "page", id: `page_demo_${spec.seed}`, name: spec.name },
      { kind: "instagram", id: `ig_demo_${spec.seed}`, name: spec.handle },
    ],
    campaigns,
    adSets,
    ads,
    adDays,
    breakdowns,
    posts,
    adsYearReach: Math.round(impressions / 3.4),
    followers: {
      facebookStart: spec.organic.fbFollowers[0],
      facebook: spec.organic.fbFollowers[1],
      instagramStart: spec.organic.igFollowers[0],
      instagram: spec.organic.igFollowers[1],
    },
    notes: [
      "Demo data: a fictional brand generated from a fixed seed. No Meta account is connected.",
    ],
  };
}

function optimizationFor(spec: BrandSpec) {
  if (spec.resultKind === "purchase") return "OFFSITE_CONVERSIONS";
  if (spec.resultKind === "lead") return "LEAD_GENERATION";
  if (spec.resultKind === "messaging") return "CONVERSATIONS";
  return "LINK_CLICKS";
}

function coreAges(id: string): string[] {
  if (id === "lumiere") return ["25-34", "35-44"];
  if (id === "dewdrop") return ["25-34", "35-44"];
  return ["25-34", "35-44", "45-54"];
}

function pushSplit(
  out: BreakdownRow[],
  adSetId: string,
  dimension: BreakdownRow["dimension"],
  slices: { key: string; w: number; eff: number }[],
  totals: { spend: number; impressions: number; results: number },
) {
  const wSum = slices.reduce((a, s) => a + s.w, 0);
  const rSum = slices.reduce((a, s) => a + s.w * s.eff, 0);
  for (const s of slices) {
    out.push({
      adSetId,
      dimension,
      key: s.key,
      spend: Math.round((totals.spend * s.w) / wSum * 100) / 100,
      impressions: Math.round((totals.impressions * s.w) / wSum),
      results: Math.round((totals.results * s.w * s.eff) / rSum),
    });
  }
}

function organic(
  spec: BrandSpec,
  r: ReturnType<typeof rng>,
  year: number,
  nextArt: (layout: CreativeArt["layout"], label: string) => CreativeArt,
): OrganicPost[] {
  const o = spec.organic;
  const posts: OrganicPost[] = [];
  const topicTotal = o.topics.reduce((a, t) => a + t.weight, 0);
  const pickTopic = () => {
    let x = r.next() * topicTotal;
    for (const t of o.topics) {
      x -= t.weight;
      if (x <= 0) return t;
    }
    return o.topics[0]!;
  };
  const poisson = (lambda: number) => {
    const L = Math.exp(-lambda);
    let k = 0;
    let p = 1;
    do {
      k++;
      p *= r.next();
    } while (p > L);
    return k - 1;
  };
  let n = 0;
  for (let week = 0; week < 52; week++) {
    const weekStart = Date.UTC(year, 0, 1) + week * 7 * DAY;
    const month = new Date(weekStart).getUTCMonth();
    const quiet = o.quietMonths?.includes(month + 1) ? 0.3 : 1;
    for (const platform of ["facebook", "instagram"] as const) {
      const count = poisson((platform === "facebook" ? o.fbPerWeek : o.igPerWeek) * quiet);
      for (let i = 0; i < count; i++) {
        const dow = r.chance(0.7) ? r.pick(o.days) : r.int(0, 6);
        const jan1Dow = new Date(Date.UTC(year, 0, 1)).getUTCDay();
        const offset = (dow - jan1Dow + 7) % 7;
        const hour = r.chance(0.75) ? r.pick(o.hours) : r.int(7, 22);
        const ts = weekStart + offset * DAY + hour * 3_600_000 + r.int(0, 59) * 60_000;
        if (new Date(ts).getUTCFullYear() !== year) continue;
        const topic = pickTopic();
        const type =
          platform === "instagram"
            ? r.chance(0.42)
              ? "reel"
              : r.chance(0.5)
                ? "carousel"
                : "photo"
            : r.pick(["photo", "photo", "photo", "video", "link", "text", "reel"] as const);
        const typeMult = { reel: 1.7, carousel: 1.2, photo: 1, video: 1.1, link: 0.5, text: 0.6, story: 0.8 }[type];
        const growth =
          1 + (month / 11) * ((platform === "facebook" ? o.fbFollowers[1] / o.fbFollowers[0] : o.igFollowers[1] / o.igFollowers[0]) - 1);
        const viral = r.chance(0.025) ? r.range(4, 8) : 1;
        const base = platform === "facebook" ? o.fbReach : o.igReach;
        const reach = Math.round(base * topic.perf * typeMult * growth * viral * Math.exp((r.next() - 0.5) * 0.7));
        const views = Math.round(reach * (type === "reel" || type === "video" ? r.range(1.5, 2.1) : r.range(1.15, 1.45)));
        const eng = (platform === "instagram" ? 0.048 : 0.026) * Math.sqrt(topic.perf) * r.noise(0.25);
        const likes = Math.round(reach * eng);
        const caption = r.pick(topic.captions);
        n++;
        posts.push({
          id: `${spec.id}_${platform === "facebook" ? "fb" : "ig"}_${n}`,
          platform,
          type,
          createdTime: new Date(ts).toISOString(),
          caption,
          topic: topic.topic,
          views,
          reach,
          likes,
          comments: Math.round(likes * r.range(0.03, 0.09) * (caption.includes("?") ? 2 : 1)),
          shares: Math.round(likes * r.range(0.04, 0.12) * (topic.perf > 1.3 ? 1.6 : 1)),
          saves: platform === "instagram" ? Math.round(likes * r.range(0.05, 0.16) * (/tip|how|routine|drill|save/i.test(topic.topic + caption) ? 2.2 : 1)) : 0,
          art: nextArt(type === "reel" ? "ugc" : r.pick(["center", "split", "type"] as const), topic.topic),
        });
      }
    }
  }
  // The boosted posts behind "Boost | ..." campaigns also exist as organic Page posts.
  spec.campaigns
    .filter((c) => c.name.startsWith("Boost"))
    .forEach((c) => {
      const ad = c.adSets[0]!.ads[0]!;
      const ts = dayTs(year, c.start) - DAY + 11 * 3_600_000;
      const reach = Math.round(o.fbReach * 0.55);
      posts.push({
        id: `${spec.id}_fb_boost_${slug(ad.label)}`,
        platform: "facebook",
        type: "photo",
        createdTime: new Date(ts).toISOString(),
        caption: ad.body,
        topic: "Promos",
        views: Math.round(reach * 1.2),
        reach,
        likes: Math.round(reach * 0.012),
        comments: 1,
        shares: 0,
        saves: 0,
        boosted: true,
        art: nextArt(ad.layout, ad.label),
      });
    });
  posts.sort((a, b) => a.createdTime.localeCompare(b.createdTime));
  return posts;
}
