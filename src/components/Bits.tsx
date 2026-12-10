import type { AdSummary, Digest, PostSummary } from "@shared/digest";
import { HOOK_LABELS } from "@shared/digest";
import { compact, int, money, pct, resultShort } from "@shared/format";
import { Sparkles } from "lucide-react";
import { Facebook, Instagram } from "./Icons";
import { Thumb } from "./Art";

export function useMoney(d: Digest) {
  return (v: number, digits?: number) => money(v, d.brand.currency, digits);
}

export function AdRow({ ad, d, rank, note, kind }: { ad: AdSummary; d: Digest; rank: number; note?: string; kind: "top" | "waste" }) {
  const m = useMoney(d);
  return (
    <li className={`ad-row ${kind}`} data-testid={`ad-${kind}`}>
      <span className="rank">{rank}</span>
      <Thumb art={ad.art} url={ad.thumbnailUrl} alt={`Creative for ${ad.name}`} size={72} />
      <div className="ad-main">
        <div className="ad-name">{ad.name}</div>
        <div className="ad-hook">“{ad.hook}”</div>
        <div className="chips">
          <span className="chip">{ad.format.charAt(0).toUpperCase() + ad.format.slice(1)}</span>
          <span className="chip">{HOOK_LABELS[ad.hookType]}</span>
          <span className="chip subtle">{ad.audience}</span>
        </div>
        {note && (
          <p className="ai-note">
            <Sparkles size={13} /> {note}
          </p>
        )}
      </div>
      <div className="ad-stats">
        <strong>{ad.cpr === null ? "No results" : m(ad.cpr)}</strong>
        <small>per {d.brand.resultLabel.replace(/s\b.*$/, "")}</small>
        <small>
          {m(ad.spend, 0)} · {int(ad.results)} {resultShort(d.brand.resultLabel)}
        </small>
        {ad.roas !== null && <small>{ad.roas.toFixed(1)}× ROAS</small>}
        {kind === "waste" && <small className="bad-text">≈{m(ad.wasted, 0)} over average</small>}
      </div>
    </li>
  );
}

export function PostCard({ p }: { p: PostSummary }) {
  return (
    <article className="post-card" data-testid="post-card">
      <Thumb art={p.art} url={p.imageUrl} alt={`${p.platform} post`} size={120} className="post-img" />
      <div className="post-body">
        <div className="post-meta">
          {p.platform === "instagram" ? <Instagram size={14} /> : <Facebook size={14} />}
          {p.type} · {new Date(p.createdTime).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" })}
          {p.boosted && <span className="chip">boosted</span>}
        </div>
        <p className="post-caption">{p.caption}</p>
        <div className="post-stats">
          <span>
            <strong>{compact(p.engagements)}</strong> engagements
          </span>
          <span>
            <strong>{compact(p.reach)}</strong> reach
          </span>
          <span>
            <strong>{pct(p.engagementRate)}</strong> rate
          </span>
        </div>
      </div>
    </article>
  );
}

export function Stat({ value, label, tone }: { value: string; label: string; tone?: "good" | "bad" }) {
  return (
    <div className={`stat ${tone ?? ""}`}>
      <div className="stat-value">{value}</div>
      <div className="stat-label">{label}</div>
    </div>
  );
}

export function AiBadge({ mode }: { mode: string }) {
  const text = mode === "live" ? "Written by AI (gpt-4.1-mini)" : mode === "fallback" ? "AI unavailable: template copy" : "Mock AI: template copy, no model call";
  return (
    <span className="ai-badge" title="Every number comes from your data. AI only writes the words around them.">
      <Sparkles size={12} /> {text}
    </span>
  );
}

export function DemoBanner({ d }: { d: Digest }) {
  if (d.source !== "demo") return null;
  return (
    <div className="demo-banner" role="note">
      Demo data: {d.brand.name} is a fictional {d.brand.category.replace(/^[A-Z][a-z]/, (c) => c.toLowerCase())} in {d.brand.city}. No Meta account is connected.
    </div>
  );
}
