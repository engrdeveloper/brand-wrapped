import type { Digest } from "./digest.ts";
import type { Recap } from "./recap.ts";
import type { CreativeArt, Currency } from "./types.ts";
import { creativeSvg, esc, wrap } from "./art.ts";
import { compact, money, MONTHS_LONG } from "./format.ts";
import { APP_NAME } from "./brand.ts";

export interface ShareSnapshot {
  v: 1;
  source: "demo" | "meta";
  brandName: string;
  handle: string;
  year: number;
  accent: string;
  currency: Currency;
  resultLabel: string;
  persona: string;
  tagline: string;
  stats: {
    results: number;
    cpr: number | null;
    roas: number | null;
    spend: number | null;
    views: number;
    posts: number;
    bestMonth: number | null;
    engagementRate: number;
  };
  topAd: { label: string; cpr: number | null; art?: CreativeArt; thumbnailUrl?: string } | null;
  topPost: { caption: string; platform: string; engagements: number; art?: CreativeArt; imageUrl?: string } | null;
  toast: string;
  roast: string;
}

export function makeSnapshot(d: Digest, r: Recap, opts: { showSpend: boolean }): ShareSnapshot {
  const top = d.ads.topAds[0];
  const posts = [...d.organic.topPosts.instagram, ...d.organic.topPosts.facebook].sort((a, b) => b.engagements - a.engagements);
  const p = posts[0];
  const reach = d.organic.facebook.reach + d.organic.instagram.reach;
  return {
    v: 1,
    source: d.source,
    brandName: d.brand.name,
    handle: d.brand.handle,
    year: d.year,
    accent: d.brand.accent,
    currency: d.brand.currency,
    resultLabel: d.brand.resultLabel,
    persona: r.persona,
    tagline: r.tagline,
    stats: {
      results: d.ads.results,
      cpr: d.ads.cpr,
      roas: d.ads.roas,
      spend: opts.showSpend ? d.ads.spend : null,
      views: d.ads.impressions + d.cross.organicViews,
      posts: d.organic.facebook.posts + d.organic.instagram.posts,
      bestMonth: d.ads.bestMonth,
      engagementRate: reach ? (d.organic.facebook.engagements + d.organic.instagram.engagements) / reach : 0,
    },
    topAd: top ? { label: top.art?.label ?? top.name.split("|").pop()!.trim(), cpr: top.cpr, art: top.art, thumbnailUrl: top.thumbnailUrl } : null,
    topPost: p ? { caption: p.caption, platform: p.platform, engagements: p.engagements, art: p.art, imageUrl: p.imageUrl } : null,
    toast: r.toast[0] ?? "",
    roast: r.roast[0] ?? "",
  };
}

const SERIF = "Fraunces, Georgia, serif";
const SANS = "Inter, Helvetica, Arial, sans-serif";

function inner(svg: string, x: number, y: number, size: number) {
  return svg.replace("<svg ", `<svg x="${x}" y="${y}" width="${size}" height="${size}" `).replace(/ width="\d+" height="\d+">/, ">");
}

// 1200x630 Open Graph card, or 1080x1350 portrait post card.
export function cardSvg(s: ShareSnapshot, format: "og" | "post" = "og"): string {
  const W = format === "og" ? 1200 : 1080;
  const H = format === "og" ? 630 : 1350;
  const a = s.accent;
  const stat = (x: number, y: number, big: string, small: string) =>
    `<text x="${x}" y="${y}" font-family="${SERIF}" font-weight="800" font-size="64" fill="#FFF7EE">${esc(big)}</text><text x="${x}" y="${y + 34}" font-family="${SANS}" font-size="22" fill="#CFC4B8">${esc(small)}</text>`;
  const stats = [
    [compact(s.stats.results), s.resultLabel],
    s.stats.roas ? [`${s.stats.roas.toFixed(1)}×`, "return on ad spend"] : [s.stats.cpr !== null ? money(s.stats.cpr, s.currency) : "–", `per ${s.resultLabel.replace(/s\b.*$/, "")}`],
    [compact(s.stats.views), "views, paid + organic"],
  ] as const;
  const art = s.topAd?.art ? creativeSvg(s.topAd.art, { size: 400, font: SANS }) : null;
  const persona = wrap(s.persona, format === "og" ? 28 : 24, 2);
  const toast = wrap(s.toast, format === "og" ? 62 : 52, format === "og" ? 2 : 3);
  const label = s.source === "demo" ? `${APP_NAME} · demo data` : APP_NAME;

  if (format === "og") {
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
<rect width="${W}" height="${H}" fill="#17120F"/>
<circle cx="1120" cy="40" r="260" fill="${a}" opacity=".22"/><circle cx="60" cy="640" r="200" fill="${a}" opacity=".12"/>
<text x="64" y="86" font-family="${SANS}" font-weight="700" font-size="22" letter-spacing="4" fill="${a}">${esc(`${s.year} WRAPPED`)}</text>
<text x="64" y="150" font-family="${SERIF}" font-weight="800" font-size="60" fill="#FFF7EE">${esc(wrap(s.brandName, 24, 1)[0] ?? "")}</text>
${persona.map((l, i) => `<text x="64" y="${206 + i * 44}" font-family="${SERIF}" font-weight="600" font-size="38" fill="${a}">${esc(l)}</text>`).join("")}
${stats.map(([b, sm], i) => stat(64 + i * 245, 380, b, sm)).join("")}
${toast.map((l, i) => `<text x="64" y="${500 + i * 32}" font-family="${SANS}" font-size="24" fill="#EDE3D8">${esc(l)}</text>`).join("")}
<text x="64" y="590" font-family="${SANS}" font-weight="700" font-size="20" fill="#9C8F82">${esc(label)}</text>
${art ? `<rect x="828" y="150" width="320" height="320" rx="28" fill="#000" opacity=".25"/>${inner(art, 836, 158, 304)}<text x="988" y="510" text-anchor="middle" font-family="${SANS}" font-weight="700" font-size="20" fill="#CFC4B8">TOP AD${s.topAd?.cpr != null ? ` · ${esc(money(s.topAd.cpr, s.currency))} per result` : ""}</text>` : ""}
</svg>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
<rect width="${W}" height="${H}" fill="#17120F"/>
<circle cx="980" cy="120" r="340" fill="${a}" opacity=".22"/><circle cx="80" cy="1300" r="260" fill="${a}" opacity=".12"/>
<text x="80" y="130" font-family="${SANS}" font-weight="700" font-size="28" letter-spacing="5" fill="${a}">${esc(`${s.year} WRAPPED`)}</text>
<text x="80" y="210" font-family="${SERIF}" font-weight="800" font-size="72" fill="#FFF7EE">${esc(wrap(s.brandName, 20, 1)[0] ?? "")}</text>
${persona.map((l, i) => `<text x="80" y="${280 + i * 54}" font-family="${SERIF}" font-weight="600" font-size="46" fill="${a}">${esc(l)}</text>`).join("")}
${art ? `${inner(art, 80, 420, 420)}<text x="80" y="880" font-family="${SANS}" font-weight="700" font-size="24" fill="#CFC4B8">TOP AD · ${esc(s.topAd?.label ?? "")}</text>` : ""}
${stats.map(([b, sm], i) => stat(560, 500 + i * 140, b, sm)).join("")}
${toast.map((l, i) => `<text x="80" y="${990 + i * 40}" font-family="${SANS}" font-size="30" fill="#EDE3D8">${esc(l)}</text>`).join("")}
${s.stats.bestMonth ? `<text x="80" y="1170" font-family="${SANS}" font-size="28" fill="#CFC4B8">Best month: <tspan fill="#FFF7EE" font-weight="700">${MONTHS_LONG[s.stats.bestMonth - 1]}</tspan> · ${compact(s.stats.posts)} posts</text>` : ""}
<text x="80" y="1270" font-family="${SANS}" font-weight="700" font-size="26" fill="#9C8F82">${esc(label)}</text>
</svg>`;
}
