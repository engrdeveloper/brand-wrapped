// The "words" layer around the digest. Numbers in the plan are computed in code;
// the AI (or the mock below) only writes the copy. Mock output is deterministic.
import type { AdSummary, Digest } from "./digest.ts";
import { HOOK_LABELS, STYLE_LABELS } from "./digest.ts";
import { DAYS, MONTHS_LONG, compact, money, pct } from "./format.ts";

export interface PlanItem {
  name: string;
  why: string;
  change: string;
}

export interface BudgetPlan {
  total2027: number;
  total2026: number;
  monthly: number[];
  scale: PlanItem[];
  stop: PlanItem[];
  test: PlanItem[];
  reallocated: number;
}

export interface RecapWords {
  persona: string;
  tagline: string;
  toast: string[];
  roast: string[];
  creativeInsights: { title: string; body: string }[];
  hookVerdict: string;
  audienceInsight: string;
  organicInsight: string;
  planHeadline: string;
  adNotes: Record<string, string>;
}

export interface Recap extends RecapWords {
  mode: "mock" | "live" | "fallback";
  plan: BudgetPlan;
}

const cur = (d: Digest, v: number) => money(v, d.brand.currency);

export const HOOK_NOUN: Record<string, string> = {
  pov: "a POV line",
  scarcity: "scarcity or a deadline",
  social_proof: "social proof",
  question: "a question",
  number: "a number",
  offer: "the offer",
  statement: "a plain statement",
};

export const BAND_PHRASE = ["nights", "early mornings", "mornings", "middays", "evenings", "late evenings"];

export function computePlan(d: Digest): BudgetPlan {
  const a = d.ads;
  const reallocated = Math.round(a.wastedTotal * 0.8);
  const total2026 = a.spend;
  const total2027 = Math.round(total2026 * 1.1);
  const weights = a.monthly.map((m) => {
    if (!m.results || !a.cpr || !m.cpr) return 0.5;
    const eff = a.cpr / m.cpr;
    return Math.max(0.35, Math.min(1.8, eff)) * (0.6 + (m.spend / Math.max(1, a.spend)) * 12 * 0.4);
  });
  const wSum = weights.reduce((x, y) => x + y, 0) || 1;
  const monthly = weights.map((w) => Math.round((total2027 * w) / wSum));
  const scale = a.topAds.slice(0, 3).map((ad) => ({
    name: ad.name,
    why: `${ad.cpr !== null ? cur(d, ad.cpr) : "–"} per ${singular(d)} vs ${a.cpr !== null ? cur(d, a.cpr) : "–"} account average${ad.roas ? `, ${ad.roas.toFixed(1)}× ROAS` : ""}.`,
    change: `+${Math.round(Math.min(60, 20 + ((a.cpr ?? 0) / Math.max(0.01, ad.cpr ?? 1) - 1) * 40))}% budget`,
  }));
  const stop: PlanItem[] = a.wasters.slice(0, 3).map((ad) => ({
    name: ad.name,
    why: `${cur(d, ad.spend)} spent at ${ad.cpr !== null ? cur(d, ad.cpr) : "no results"} per ${singular(d)}. About ${cur(d, ad.wasted)} above your average.`,
    change: "Switch off",
  }));
  const worstPlacement = [...a.placements].filter((p) => p.share > 0.02).sort((x, y) => (y.cpr ?? 1e9) - (x.cpr ?? 1e9))[0];
  if (worstPlacement && a.cpr && worstPlacement.cpr && worstPlacement.cpr > a.cpr * 2) {
    stop.push({
      name: `${worstPlacement.label} placement`,
      why: `${pct(worstPlacement.share, 0)} of spend at ${cur(d, worstPlacement.cpr)} per ${singular(d)}.`,
      change: "Exclude placement",
    });
  }
  const bestHook = [...a.hooks].filter((h) => h.share > 0.03 && h.cpr).sort((x, y) => (x.cpr ?? 0) - (y.cpr ?? 0))[0];
  const bestStyle = [...a.styles].filter((h) => h.share > 0.03 && h.cpr && h.key !== "unknown").sort((x, y) => (x.cpr ?? 0) - (y.cpr ?? 0))[0];
  const topTopic = d.organic.topics[0];
  const candidate = d.cross.boostCandidates[0];
  const test: PlanItem[] = [];
  if (bestHook)
    test.push({
      name: `More "${HOOK_LABELS[bestHook.key as keyof typeof HOOK_LABELS]}" hooks`,
      why: `Your cheapest hook style at ${bestHook.cpr ? cur(d, bestHook.cpr) : "–"} per ${singular(d)}. Write 3 new ads that open this way.`,
      change: `${cur(d, Math.round(total2027 * 0.05))} test budget`,
    });
  if (candidate)
    test.push({
      name: `Turn your best organic post into an ad`,
      why: `"${clip(candidate.caption, 60)}" hit ${pct(candidate.engagementRate)} engagement with no spend.`,
      change: `${cur(d, Math.round(total2027 * 0.03))} test budget`,
    });
  if (bestStyle)
    test.push({
      name: `${STYLE_LABELS[bestStyle.key] ?? bestStyle.label} creative in ${a.worstMonth ? MONTHS_LONG[a.worstMonth - 1] : "your slow months"}`,
      why: `Your slowest month costs the most per ${singular(d)}; your best-performing creative style might save it.`,
      change: `${cur(d, Math.round(total2027 * 0.02))} test budget`,
    });
  else if (topTopic)
    test.push({ name: `Ads about "${topTopic.topic}"`, why: `Your strongest organic topic (${topTopic.lift.toFixed(1)}× average engagement).`, change: "Small test" });
  return { total2027, total2026, monthly, scale, stop, test, reallocated };
}

export function singular(d: Digest) {
  const label = d.brand.resultLabel;
  if (label === "orders") return "order";
  if (label === "trial sign-ups") return "sign-up";
  if (label.startsWith("table bookings")) return "booking";
  return "result";
}

function clip(text: string, n: number) {
  return text.length > n ? `${text.slice(0, n - 1).trimEnd()}…` : text;
}

function styleRead(ad: AdSummary) {
  const style = STYLE_LABELS[ad.style] ?? "Creative";
  const art = ad.art?.label ? `"${ad.art.label}"` : "This creative";
  const tone =
    ad.style === "ugc"
      ? "looks shot on a phone, which reads as real people rather than an ad"
      : ad.style === "split"
        ? "uses a split layout that makes the payoff obvious in one glance"
        : ad.style === "center"
          ? "is a clean product hero: pretty, but it tells the viewer nothing new"
          : ad.style === "type"
            ? "is mostly text on a flat background, so it is easy to scroll past"
            : "could not be classified";
  return `${art} (${style}) ${tone}.`;
}

export function mockWords(d: Digest): RecapWords {
  const a = d.ads;
  const o = d.organic;
  const one = singular(d);
  const bestHook = [...a.hooks].filter((h) => h.share > 0.03 && h.cpr).sort((x, y) => (x.cpr ?? 0) - (y.cpr ?? 0))[0];
  const worstHook = [...a.hooks].filter((h) => h.share > 0.03 && h.cpr).sort((x, y) => (y.cpr ?? 0) - (x.cpr ?? 0))[0];
  const bestStyle = [...a.styles].filter((h) => h.share > 0.03 && h.cpr && h.key !== "unknown").sort((x, y) => (x.cpr ?? 0) - (y.cpr ?? 0))[0];
  const worstStyle = [...a.styles].filter((h) => h.share > 0.03 && h.cpr && h.key !== "unknown").sort((x, y) => (y.cpr ?? 0) - (x.cpr ?? 0))[0];
  const bestAge = [...a.ages].filter((x) => x.share > 0.04 && x.cpr).sort((x, y) => (x.cpr ?? 0) - (y.cpr ?? 0))[0];
  const worstAge = [...a.ages].filter((x) => x.share > 0.02 && x.cpr).sort((x, y) => (y.cpr ?? 0) - (x.cpr ?? 0))[0];
  const bestPl = [...a.placements].filter((x) => x.share > 0.04 && x.cpr).sort((x, y) => (x.cpr ?? 0) - (y.cpr ?? 0))[0];
  const worstPl = [...a.placements].filter((x) => x.share > 0.02 && x.cpr).sort((x, y) => (y.cpr ?? 0) - (x.cpr ?? 0))[0];
  const top = a.topAds[0];
  const waste = a.wasters[0];
  const topTopic = o.topics[0];
  const solidTopics = o.topics.filter((t) => t.posts >= 3);
  const lowTopic = solidTopics[solidTopics.length - 1];
  const h = o.habits;

  const PERSONAS: Record<string, string[]> = {
    scarcity: ["The Velvet-Rope Marketer", "The Last-Spot Whisperer"],
    pov: ["The Phone-Camera Auteur", "The Main-Character Marketer"],
    question: ["The Professional Question-Asker", "The Curiosity Merchant"],
    social_proof: ["The Word-of-Mouth Machine", "The Review Collector"],
    number: ["The Listicle Laureate", "The Numbers Person"],
    offer: ["The Deal Dealer", "The Coupon Poet"],
    statement: ["The Quiet Optimiser", "The Understated Brand"],
  };
  const pool = PERSONAS[bestHook?.key ?? "statement"] ?? PERSONAS.statement!;
  const persona = pool[(d.brand.id.length + 1) % pool.length]!;

  const toast = [
    top
      ? `"${top.name.split("|").pop()!.trim()}" brought in ${top.results.toLocaleString("en-US")} ${d.brand.resultLabel} at ${top.cpr !== null ? cur(d, top.cpr) : "–"} each. That's ${a.cpr && top.cpr ? (a.cpr / top.cpr).toFixed(1) : "–"}× better than your average.`
      : `You kept the ads quiet this year.`,
    a.bestMonth
      ? `${MONTHS_LONG[a.bestMonth - 1]} was your month: ${(() => {
          const m = a.monthly[a.bestMonth - 1]!;
          return `${m.results.toLocaleString("en-US")} ${d.brand.resultLabel} at ${m.cpr !== null ? cur(d, m.cpr) : "–"} each`;
        })()}.`
      : `Your posting carried the year.`,
    topTopic
      ? `"${topTopic.topic}" posts got ${topTopic.lift.toFixed(1)}× your average engagement. Make more of those.`
      : `Your followers stuck around.`,
  ];
  const roast = [
    waste
      ? `"${waste.name.split("|").pop()!.trim()}" cost ${cur(d, waste.spend)}${waste.cpr !== null ? ` at ${cur(d, waste.cpr)} per ${one}` : " and got nothing back"}. It would have been cheaper to just hand out flyers.`
      : `No real money-wasters this year. Suspicious.`,
    worstPl && worstPl.cpr && a.cpr && worstPl.cpr > a.cpr * 2
      ? `You spent ${cur(d, worstPl.spend)} on ${worstPl.label}, where each ${one} cost ${(worstPl.cpr / a.cpr).toFixed(1)}× your average.${worstPl.label === "Audience Network" ? " Somebody's mobile game loved you." : " That placement didn't earn its keep."}`
      : `Your placements were fine. Your ${MONTHS_LONG[(a.worstMonth ?? 7) - 1]} was not.`,
    lowTopic
      ? `${lowTopic.posts} "${lowTopic.topic}" posts averaged ${lowTopic.lift.toFixed(2)}× your normal engagement. Your followers scrolled straight past them.`
      : `You posted ${h.postsPerWeek.toFixed(1)} times a week and called it a strategy.`,
  ];

  const creativeInsights = [
    bestStyle && worstStyle
      ? {
          title: `${STYLE_LABELS[bestStyle.key]} beat ${STYLE_LABELS[worstStyle.key]?.toLowerCase()}`,
          body: `${STYLE_LABELS[bestStyle.key]} creatives cost ${bestStyle.cpr ? cur(d, bestStyle.cpr) : "–"} per ${one}; ${STYLE_LABELS[worstStyle.key]?.toLowerCase()} cost ${worstStyle.cpr ? cur(d, worstStyle.cpr) : "–"}. ${worstStyle.key === "type" ? "Text-only ads were the easiest thing on the feed to scroll past." : "Polish didn't pay this year."}`,
        }
      : { title: "Not enough creative variety", body: "Run at least 3 creative styles next year so there is something to compare." },
    bestHook
      ? {
          title: `Best hook: ${HOOK_LABELS[bestHook.key as keyof typeof HOOK_LABELS]}`,
          body: `Ads that opened with ${HOOK_NOUN[bestHook.key]} cost ${bestHook.cpr ? cur(d, bestHook.cpr) : "–"} per ${one}${worstHook && worstHook.key !== bestHook.key ? `, vs ${worstHook.cpr ? cur(d, worstHook.cpr) : "–"} for ${HOOK_NOUN[worstHook.key]}` : ""}.`,
        }
      : { title: "Hooks", body: "Not enough ads to compare hooks." },
    a.formats.length
      ? (() => {
          const f = [...a.formats].filter((x) => x.cpr && x.share > 0.03).sort((x, y) => (x.cpr ?? 0) - (y.cpr ?? 0));
          const b = f[0];
          const w = f[f.length - 1];
          return {
            title: `${b?.label ?? "–"} was your best format`,
            body: `${b?.label ?? "–"} took ${pct(b?.share ?? 0, 0)} of spend at ${b?.cpr ? cur(d, b.cpr) : "–"} per ${one}. ${w && w !== b ? `${w.label} came last at ${w.cpr ? cur(d, w.cpr) : "–"}.` : ""}`,
          };
        })()
      : { title: "Formats", body: "No ads this year." },
  ];

  const adNotes: Record<string, string> = {};
  for (const ad of [...a.topAds, ...a.wasters]) {
    const good = a.topAds.includes(ad);
    adNotes[ad.id] = `${styleRead(ad)} It opens with ${HOOK_NOUN[ad.hookType]}${good ? ", which sounds like a person talking" : ", which gives nobody a reason to stop scrolling"}.`;
  }

  return {
    persona,
    tagline: `${d.brand.name}'s ${d.year}: ${compact(a.results)} ${d.brand.resultLabel}, ${compact(o.facebook.posts + o.instagram.posts)} posts, ${compact(a.impressions + d.cross.organicViews)} views.`,
    toast,
    roast,
    creativeInsights,
    hookVerdict: bestHook
      ? `Your audience stops for ${HOOK_NOUN[bestHook.key]}. Put that line first, before the logo, the offer or the product name.`
      : "Not enough ads to read hooks.",
    audienceInsight:
      bestAge && worstAge && bestPl
        ? `${bestAge.label}-year-olds were your cheapest ${d.brand.resultLabel} (${bestAge.cpr ? cur(d, bestAge.cpr) : "–"}). ${worstAge.label} cost ${worstAge.cpr ? cur(d, worstAge.cpr) : "–"}. ${bestPl.label} was your best placement${worstPl && worstPl !== bestPl ? `; ${worstPl.label} was your worst` : ""}.`
        : "Not enough audience data.",
    organicInsight: `You posted most on ${DAYS[h.mostUsedDay]} ${BAND_PHRASE[h.mostUsedBand]}, but your posts did best on ${DAYS[h.bestDay]} ${BAND_PHRASE[h.bestBand]}. Your longest break was ${h.longestGapDays} days, in ${MONTHS_LONG[h.quietestMonth - 1]}.`,
    planHeadline: `Move about ${cur(d, Math.round(a.wastedTotal * 0.8))} away from what didn't work and into what did.`,
    adNotes,
  };
}

export function mockRecap(d: Digest): Recap {
  return { mode: "mock", ...mockWords(d), plan: computePlan(d) };
}
