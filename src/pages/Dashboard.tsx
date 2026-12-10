import type { Digest } from "@shared/digest";
import { HOOK_LABELS } from "@shared/digest";
import { MONTHS, MONTHS_LONG, compact, int, money, pct, resultShort } from "@shared/format";
import type { Recap } from "@shared/recap";
import { Play } from "lucide-react";
import type { CSSProperties } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { AdRow, AiBadge, DemoBanner, PostCard, Stat } from "../components/Bits";
import { Bars, Heatmap, LineChart, SplitBar } from "../components/Charts";
import { Layout } from "../components/Layout";
import { ShareButton } from "../components/Share";
import { useWrap } from "../useWrap";
import { Loading } from "./Loading";

const TABS = [
  ["overview", "Overview"],
  ["ads", "Ads"],
  ["creatives", "Creatives & hooks"],
  ["audiences", "Audiences"],
  ["organic", "Organic"],
  ["plan", "2027 plan"],
  ["share", "Share"],
] as const;

export function DashboardPage() {
  const { source = "demo", id = "" } = useParams();
  const state = useWrap(source, id);
  const [params, setParams] = useSearchParams();
  const tab = params.get("tab") ?? "overview";
  if (state.status !== "ready") return <Loading state={state} />;
  const { digest: d, recap: r } = state.data;
  return (
    <Layout wide>
      <div className="dash" style={{ "--accent": d.brand.accent } as CSSProperties}>
        <DemoBanner d={d} />
        <div className="dash-head">
          <div>
            <p className="kicker">{d.year} wrapped</p>
            <h1 className="dash-title">
              {d.brand.emoji} {d.brand.name}
            </h1>
            <p className="muted">
              {[d.brand.category, d.brand.city, d.brand.handle].filter(Boolean).join(" · ")} · {r.persona}
            </p>
          </div>
          <Link to={`/wrap/${source}/${id}`} className="btn" data-testid="play-story">
            <Play size={16} /> Play the story
          </Link>
        </div>
        <nav className="tabs" role="tablist">
          {TABS.map(([key, label]) => (
            <button key={key} role="tab" aria-selected={tab === key} className={tab === key ? "active" : ""} onClick={() => setParams({ tab: key })}>
              {label}
            </button>
          ))}
        </nav>
        <div className="tab-body" data-testid={`tab-${tab}`}>
          {tab === "overview" && <Overview d={d} r={r} />}
          {tab === "ads" && <Ads d={d} r={r} />}
          {tab === "creatives" && <Creatives d={d} r={r} />}
          {tab === "audiences" && <Audiences d={d} r={r} />}
          {tab === "organic" && <Organic d={d} r={r} />}
          {tab === "plan" && <Plan d={d} r={r} />}
          {tab === "share" && <ShareTab d={d} r={r} source={source} id={id} />}
        </div>
        {d.notes.length > 0 && (
          <ul className="notes">
            {d.notes.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
        )}
      </div>
    </Layout>
  );
}

type P = { d: Digest; r: Recap };
const mf = (d: Digest) => (v: number, digits?: number) => money(v, d.brand.currency, digits);
const unitOf = (d: Digest) => d.brand.resultLabel.replace(/s\b.*$/, "");

function Overview({ d, r }: P) {
  const m = mf(d);
  const a = d.ads;
  const o = d.organic;
  return (
    <>
      <div className="stats-grid">
        <Stat value={m(a.spend, 0)} label="ad spend" />
        <Stat value={int(a.results)} label={d.brand.resultLabel} />
        <Stat value={a.cpr !== null ? m(a.cpr) : "–"} label={`per ${unitOf(d)}`} />
        {a.roas !== null ? <Stat value={`${a.roas.toFixed(2)}×`} label="ROAS" tone="good" /> : <Stat value={m(a.cpm)} label="CPM" />}
        <Stat value={compact(a.reach)} label="people reached by ads" />
        <Stat value={compact(d.cross.organicViews)} label="organic views" />
        <Stat value={int(o.facebook.posts + o.instagram.posts)} label="posts" />
        <Stat value={o.instagram.growth !== null ? `+${pct(o.instagram.growth, 0)}` : "n/a"} label="Instagram followers" tone="good" />
      </div>
      <div className="grid-2">
        <section className="card">
          <h3>Cost per {unitOf(d)} by month</h3>
          <LineChart label="Cost per result by month" values={a.monthly.map((x) => x.cpr)} format={(v) => m(v)} highlight={a.bestMonth} low={a.worstMonth} />
        </section>
        <section className="card">
          <h3>Spend by month</h3>
          <Bars rows={a.monthly.map((x) => ({ label: `${MONTHS[x.month - 1]!} · ${compact(x.results)} ${resultShort(d.brand.resultLabel)}`, value: x.spend }))} format={(v) => m(v, 0)} />
        </section>
      </div>
      <div className="grid-2">
        <section className="card good-card">
          <h3>Toast 🥂</h3>
          <ul className="quote-list small">
            {r.toast.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </section>
        <section className="card bad-card">
          <h3>Roast 🔥</h3>
          <ul className="quote-list small">
            {r.roast.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
          <AiBadge mode={r.mode} />
        </section>
      </div>
    </>
  );
}

function Ads({ d, r }: P) {
  const m = mf(d);
  const a = d.ads;
  return (
    <>
      <section className="card">
        <h3>Top {a.topAds.length} ads</h3>
        <ol className="ad-list">
          {a.topAds.map((ad, i) => (
            <AdRow key={ad.id} ad={ad} d={d} rank={i + 1} kind="top" note={r.adNotes[ad.id]} />
          ))}
        </ol>
      </section>
      <section className="card">
        <h3>
          The {a.wasters.length} biggest money-wasters <span className="muted">· ≈{m(a.wastedTotal, 0)} above your average cost</span>
        </h3>
        <ol className="ad-list">
          {a.wasters.map((ad, i) => (
            <AdRow key={ad.id} ad={ad} d={d} rank={i + 1} kind="waste" note={r.adNotes[ad.id]} />
          ))}
        </ol>
        <AiBadge mode={r.mode} />
      </section>
      <section className="card">
        <h3>Campaigns</h3>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Campaign</th>
                <th>Objective</th>
                <th>Spend</th>
                <th>{d.brand.resultLabel}</th>
                <th>Per {unitOf(d)}</th>
                {a.roas !== null && <th>ROAS</th>}
              </tr>
            </thead>
            <tbody>
              {a.campaigns.map((c) => (
                <tr key={c.key}>
                  <td>{c.label}</td>
                  <td className="muted">{c.objective.replace("OUTCOME_", "").toLowerCase()}</td>
                  <td>{m(c.spend, 0)}</td>
                  <td>{int(c.results)}</td>
                  <td className={c.cpr !== null && a.cpr !== null && c.cpr > a.cpr * 1.3 ? "bad-text" : ""}>{c.cpr !== null ? m(c.cpr) : "–"}</td>
                  {a.roas !== null && <td>{c.roas ? `${c.roas.toFixed(1)}×` : "–"}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}

function Creatives({ d, r }: P) {
  const m = mf(d);
  const a = d.ads;
  return (
    <>
      <div className="grid-3">
        {r.creativeInsights.map((c) => (
          <section className="card insight" key={c.title}>
            <h3>{c.title}</h3>
            <p>{c.body}</p>
          </section>
        ))}
      </div>
      <AiBadge mode={r.mode} />
      <div className="grid-3">
        <section className="card">
          <h3>Hooks · cost per {unitOf(d)}</h3>
          <Bars rows={a.hooks.map((h) => ({ label: HOOK_LABELS[h.key as keyof typeof HOOK_LABELS] ?? h.label, value: h.cpr, sub: pct(h.share, 0) }))} format={(v) => m(v)} best worst />
          <p className="muted small">{r.hookVerdict}</p>
        </section>
        <section className="card">
          <h3>Creative style</h3>
          <Bars rows={a.styles.map((h) => ({ label: h.label, value: h.cpr, sub: pct(h.share, 0) }))} format={(v) => m(v)} best worst />
        </section>
        <section className="card">
          <h3>Format</h3>
          <Bars rows={a.formats.map((h) => ({ label: h.label, value: h.cpr, sub: pct(h.share, 0) }))} format={(v) => m(v)} best worst />
        </section>
      </div>
    </>
  );
}

function Audiences({ d, r }: P) {
  const m = mf(d);
  const a = d.ads;
  const ages = [...new Set(a.ageGender.map((x) => x.key.split("|")[0]!))].sort();
  return (
    <>
      <p className="lede-sm">{r.audienceInsight}</p>
      <div className="grid-2">
        <section className="card">
          <h3>Age · cost per {unitOf(d)}</h3>
          <Bars rows={a.ages.map((x) => ({ label: x.label, value: x.cpr, sub: pct(x.share, 0) }))} format={(v) => m(v)} best worst />
        </section>
        <section className="card">
          <h3>Placement · cost per {unitOf(d)}</h3>
          <Bars rows={a.placements.map((x) => ({ label: x.label, value: x.cpr, sub: pct(x.share, 0) }))} format={(v) => m(v)} best worst />
        </section>
      </div>
      <div className="grid-2">
        <section className="card">
          <h3>Age × gender</h3>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Age</th>
                  <th>Women</th>
                  <th>Men</th>
                </tr>
              </thead>
              <tbody>
                {ages.map((age) => (
                  <tr key={age}>
                    <td>{age}</td>
                    {["female", "male"].map((g) => {
                      const s = a.ageGender.find((x) => x.key === `${age}|${g}`);
                      return <td key={g}>{s?.cpr != null ? m(s.cpr) : "–"}</td>;
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
        <section className="card">
          <h3>Ad sets</h3>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Audience</th>
                  <th>Spend</th>
                  <th>Per {unitOf(d)}</th>
                </tr>
              </thead>
              <tbody>
                {a.adSets.map((s) => (
                  <tr key={s.key}>
                    <td>
                      {s.label}
                      <br />
                      <small className="muted">{s.audience}</small>
                    </td>
                    <td>{m(s.spend, 0)}</td>
                    <td className={s.cpr !== null && a.cpr !== null && s.cpr > a.cpr * 1.3 ? "bad-text" : s.cpr !== null && a.cpr !== null && s.cpr < a.cpr * 0.85 ? "good-text" : ""}>
                      {s.cpr !== null ? m(s.cpr) : "–"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </>
  );
}

function Organic({ d, r }: P) {
  const m = mf(d);
  const o = d.organic;
  const plat = (name: string, t: Digest["organic"]["facebook"]) => (
    <section className="card">
      <h3>{name}</h3>
      <div className="stats-grid small">
        <Stat value={int(t.posts)} label="posts" />
        <Stat value={compact(t.reach)} label="reach (summed)" />
        <Stat value={pct(t.engagementRate)} label="engagement rate" />
        <Stat value={compact(t.followers)} label={t.growth !== null ? `followers (+${pct(t.growth, 0)})` : "followers"} />
      </div>
    </section>
  );
  return (
    <>
      <div className="grid-2">
        {plat("Instagram", o.instagram)}
        {plat("Facebook", o.facebook)}
      </div>
      <div className="grid-2">
        <section className="card">
          <h3>Top Instagram posts</h3>
          {o.topPosts.instagram.map((p) => (
            <PostCard key={p.id} p={p} />
          ))}
        </section>
        <section className="card">
          <h3>Top Facebook posts</h3>
          {o.topPosts.facebook.map((p) => (
            <PostCard key={p.id} p={p} />
          ))}
        </section>
      </div>
      <div className="grid-2">
        <section className="card">
          <h3>What content worked</h3>
          <Bars rows={o.topics.map((t) => ({ label: t.topic, value: t.lift, sub: `${t.posts} posts` }))} format={(v) => `${v.toFixed(2)}×`} />
          <p className="muted small">Average engagements per post compared with your overall average.</p>
        </section>
        <section className="card">
          <h3>Posting habits</h3>
          <Heatmap grid={o.habits.grid} counts={o.habits.counts} bands={o.habits.bands} />
          <p className="muted small">{r.organicInsight}</p>
        </section>
      </div>
      <section className="card">
        <h3>Paid vs organic</h3>
        <SplitBar a={d.cross.paidViews} b={d.cross.organicViews} aLabel="Paid views" bLabel="Organic views" />
        <p>
          Your organic views would have cost about <strong>{m(d.cross.organicValue, 0)}</strong> at this year's ad prices ({m(d.ads.cpm)} per 1,000 views).
        </p>
        {d.cross.boostCandidates.length > 0 && (
          <>
            <h4>Posts to boost or turn into ads next</h4>
            <div className="grid-3">
              {d.cross.boostCandidates.map((p) => (
                <PostCard key={p.id} p={p} />
              ))}
            </div>
          </>
        )}
      </section>
    </>
  );
}

function Plan({ d, r }: P) {
  const m = mf(d);
  const p = r.plan;
  return (
    <>
      <div className="stats-grid">
        <Stat value={m(p.total2027, 0)} label="suggested 2027 budget" />
        <Stat value={`+${pct(p.total2027 / Math.max(1, p.total2026) - 1, 0)}`} label="vs 2026" />
        <Stat value={m(p.reallocated, 0)} label="moved from waste to winners" tone="good" />
      </div>
      <p className="lede-sm">{r.planHeadline}</p>
      <div className="plan-cols">
        {(
          [
            ["Scale", "good", p.scale],
            ["Stop", "bad", p.stop],
            ["Test next", "accent", p.test],
          ] as const
        ).map(([title, tone, items]) => (
          <div className={`plan-col ${tone}`} key={title}>
            <h3>{title}</h3>
            {items.map((i) => (
              <div className="plan-item" key={i.name}>
                <div className="plan-name">{i.name}</div>
                <div className="plan-change">{i.change}</div>
                <p>{i.why}</p>
              </div>
            ))}
          </div>
        ))}
      </div>
      <section className="card">
        <h3>Suggested monthly budget for 2027</h3>
        <Bars rows={p.monthly.map((v, i) => ({ label: MONTHS_LONG[i]!, value: v }))} format={(v) => m(v, 0)} />
        <p className="muted small">More budget goes to months where a {unitOf(d)} was cheap in 2026, less where it was expensive.</p>
      </section>
    </>
  );
}

function ShareTab({ d, source, id }: P & { source: string; id: string }) {
  return (
    <div className="grid-2">
      <section className="card">
        <h3>Your Wrapped card</h3>
        {source === "demo" ? (
          <>
            <img className="card-preview" src={`/api/demo/${id}/card.png`} alt={`${d.brand.name} Wrapped card`} />
            <p>
              <a className="btn ghost small" href={`/api/demo/${id}/card.png?format=post`} target="_blank" rel="noreferrer">
                Portrait version for Instagram
              </a>
            </p>
          </>
        ) : (
          <p className="muted">Create a share link to get your card. Live wraps hide your ad spend on the public page.</p>
        )}
      </section>
      <section className="card">
        <h3>Public share page</h3>
        <p className="muted">
          The share page shows your persona, headline numbers, your top ad and post, and one toast. It never shows money-wasters, audiences or the plan.
        </p>
        <ShareButton source={source} id={id} />
      </section>
    </div>
  );
}
