import type { Digest } from "@shared/digest";
import { HOOK_LABELS } from "@shared/digest";
import { DAYS, MONTHS_LONG, compact, int, money, pct } from "@shared/format";
import type { Recap } from "@shared/recap";
import { BAND_PHRASE } from "@shared/recap";
import { ChevronLeft, ChevronRight, LayoutDashboard, Share2, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useState, type CSSProperties, type ReactNode } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Thumb } from "../components/Art";
import { Bars, Heatmap, LineChart, SplitBar } from "../components/Charts";
import { AdRow, AiBadge, PostCard } from "../components/Bits";
import { ShareButton } from "../components/Share";
import { useWrap } from "../useWrap";
import { Loading } from "./Loading";

interface Slide {
  id: string;
  tone: "accent" | "ink" | "paper" | "good" | "bad";
  body: ReactNode;
}

function buildSlides(d: Digest, r: Recap, source: string, id: string): Slide[] {
  const m = (v: number, digits?: number) => money(v, d.brand.currency, digits);
  const a = d.ads;
  const o = d.organic;
  const unit = d.brand.resultLabel.replace(/s\b.*$/, "");
  const slides: Slide[] = [];
  const views = a.impressions + d.cross.organicViews;
  slides.push({
    id: "intro",
    tone: "ink",
    body: (
      <>
        <p className="kicker">{d.year} wrapped</p>
        <h1 className="mega">
          {d.brand.emoji} {d.brand.name}
        </h1>
        <p className="lede">
          {a.campaignCount} campaigns. {o.facebook.posts + o.instagram.posts} posts. {compact(views)} views.
          <br />
          Let's see how the year went.
        </p>
        <p className="hint">Tap or press → to continue</p>
      </>
    ),
  });
  if (a.has) {
    slides.push({
      id: "spend",
      tone: "accent",
      body: (
        <>
          <p className="kicker">You spent</p>
          <h1 className="mega num">{m(a.spend, 0)}</h1>
          <p className="lede">
            on Meta ads. It bought <strong>{int(a.results)}</strong> {d.brand.resultLabel}, about <strong>{Math.round(a.perWeek)}</strong> a week, at{" "}
            <strong>{a.cpr !== null ? m(a.cpr) : "–"}</strong> each.
          </p>
          <div className="stat-strip">
            <div>
              <b>{compact(a.reach)}</b>people reached
            </div>
            <div>
              <b>{compact(a.clicks)}</b>link clicks
            </div>
            {a.roas !== null ? (
              <div>
                <b>{a.roas.toFixed(1)}×</b>return on ad spend
              </div>
            ) : (
              <div>
                <b>{m(a.cpm)}</b>per 1,000 views
              </div>
            )}
          </div>
        </>
      ),
    });
    slides.push({
      id: "trend",
      tone: "paper",
      body: (
        <>
          <p className="kicker">Cost per {unit}, month by month</p>
          <h2 className="big">
            {a.bestMonth ? MONTHS_LONG[a.bestMonth - 1] : "–"} was your cheapest month. {a.worstMonth ? MONTHS_LONG[a.worstMonth - 1] : "–"} cost the most.
          </h2>
          <LineChart
            label={`Cost per ${unit} by month`}
            values={a.monthly.map((x) => x.cpr)}
            format={(v) => m(v)}
            highlight={a.bestMonth}
            low={a.worstMonth}
          />
        </>
      ),
    });
    slides.push({
      id: "top",
      tone: "good",
      body: (
        <>
          <p className="kicker">Your top {a.topAds.length} ads</p>
          <h2 className="big">The ones that earned their keep.</h2>
          <ol className="ad-list compact">
            {a.topAds.map((ad, i) => (
              <AdRow key={ad.id} ad={ad} d={d} rank={i + 1} kind="top" />
            ))}
          </ol>
        </>
      ),
    });
    slides.push({
      id: "waste",
      tone: "bad",
      body: (
        <>
          <p className="kicker">The {a.wasters.length} biggest money-wasters</p>
          <h2 className="big">
            About <span className="hl">{m(a.wastedTotal, 0)}</span> went on ads that cost more than they should.
          </h2>
          <ol className="ad-list compact">
            {a.wasters.map((ad, i) => (
              <AdRow key={ad.id} ad={ad} d={d} rank={i + 1} kind="waste" />
            ))}
          </ol>
        </>
      ),
    });
    const best = a.topAds[0];
    slides.push({
      id: "creative",
      tone: "ink",
      body: (
        <>
          <p className="kicker">What the AI saw in your creatives</p>
          <div className="creative-hero">
            {best && <Thumb art={best.art} url={best.thumbnailUrl} alt={best.name} size={220} className="hero-thumb" />}
            <div>
              {r.creativeInsights.map((c) => (
                <div className="insight" key={c.title}>
                  <h3>{c.title}</h3>
                  <p>{c.body}</p>
                </div>
              ))}
            </div>
          </div>
          <AiBadge mode={r.mode} />
        </>
      ),
    });
    slides.push({
      id: "hooks",
      tone: "paper",
      body: (
        <>
          <p className="kicker">Hooks: the first line of every ad</p>
          <h2 className="big">{r.hookVerdict}</h2>
          <Bars
            rows={a.hooks.filter((h) => h.share > 0.01).map((h) => ({ label: HOOK_LABELS[h.key as keyof typeof HOOK_LABELS] ?? h.label, value: h.cpr, sub: `${pct(h.share, 0)} of spend` }))}
            format={(v) => m(v)}
            best
            worst
          />
        </>
      ),
    });
    slides.push({
      id: "audience",
      tone: "paper",
      body: (
        <>
          <p className="kicker">Who bought it, and where</p>
          <h2 className="big">{r.audienceInsight}</h2>
          <div className="two-col">
            <Bars rows={a.ages.map((x) => ({ label: x.label, value: x.cpr }))} format={(v) => m(v)} best worst />
            <Bars rows={a.placements.slice(0, 6).map((x) => ({ label: x.label, value: x.cpr }))} format={(v) => m(v)} best worst />
          </div>
        </>
      ),
    });
  }
  if (o.has) {
    const ig = o.topPosts.instagram[0];
    const fb = o.topPosts.facebook.find((p) => p.caption !== ig?.caption) ?? o.topPosts.facebook[0];
    slides.push({
      id: "organic",
      tone: "accent",
      body: (
        <>
          <p className="kicker">Organic: no budget, all heart</p>
          <h2 className="big">
            {o.facebook.posts + o.instagram.posts} posts earned {compact(o.facebook.views + o.instagram.views)} views
            {o.instagram.growth !== null ? ` and grew Instagram by ${pct(o.instagram.growth, 0)}` : ""}.
          </h2>
          <div className="two-col">
            {ig && <PostCard p={ig} />}
            {fb && <PostCard p={fb} />}
          </div>
        </>
      ),
    });
    slides.push({
      id: "habits",
      tone: "paper",
      body: (
        <>
          <p className="kicker">Your posting habits</p>
          <h2 className="big">
            You post most on {DAYS[o.habits.mostUsedDay]} {BAND_PHRASE[o.habits.mostUsedBand]}. Your posts do best on {DAYS[o.habits.bestDay]}{" "}
            {BAND_PHRASE[o.habits.bestBand]}.
          </h2>
          <Heatmap grid={o.habits.grid} counts={o.habits.counts} bands={o.habits.bands} />
          <p className="small-print">
            {o.habits.postsPerWeek.toFixed(1)} posts a week · active {o.habits.weeksActive} of 52 weeks · longest break {o.habits.longestGapDays} days · best topic: “
            {o.topics[0]?.topic}”
          </p>
        </>
      ),
    });
  }
  if (a.has && o.has) {
    const boost = d.cross.boosted[0];
    slides.push({
      id: "cross",
      tone: "ink",
      body: (
        <>
          <p className="kicker">Paid vs organic</p>
          <h2 className="big">
            Your posts earned {compact(d.cross.organicViews)} views for free. At your ad prices, that's <span className="hl">{m(d.cross.organicValue, 0)}</span> of
            reach.
          </h2>
          <SplitBar a={d.cross.paidViews} b={d.cross.organicViews} aLabel="Paid views" bLabel="Organic views" />
          {boost && (
            <p className="lede small">
              Your boosted post (“{boost.caption.slice(0, 48)}…”) got {pct(boost.engagementRate)} engagement, compared with {pct(boost.organicAvgRate)} for your
              normal posts. Boost your best posts instead.
            </p>
          )}
        </>
      ),
    });
  }
  slides.push({
    id: "toast",
    tone: "good",
    body: (
      <>
        <p className="kicker">A toast 🥂</p>
        <ul className="quote-list">
          {r.toast.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
      </>
    ),
  });
  slides.push({
    id: "roast",
    tone: "bad",
    body: (
      <>
        <p className="kicker">And a roast 🔥</p>
        <ul className="quote-list">
          {r.roast.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
        <AiBadge mode={r.mode} />
      </>
    ),
  });
  if (a.has) {
    slides.push({
      id: "plan",
      tone: "paper",
      body: (
        <>
          <p className="kicker">Your 2027 plan</p>
          <h2 className="big">{r.planHeadline}</h2>
          <div className="plan-cols">
            <PlanCol title="Scale" tone="good" items={r.plan.scale} />
            <PlanCol title="Stop" tone="bad" items={r.plan.stop} />
            <PlanCol title="Test next" tone="accent" items={r.plan.test} />
          </div>
        </>
      ),
    });
  }
  slides.push({
    id: "persona",
    tone: "accent",
    body: (
      <>
        <p className="kicker">Your {d.year} marketing persona</p>
        <h1 className="mega">{r.persona}</h1>
        <img className="card-preview" src={source === "demo" ? `/api/demo/${id}/card.png` : undefined} alt="" hidden={source !== "demo"} />
        <div className="cta-row">
          <ShareButton source={source} id={id} />
          <Link className="btn ghost" to={`/dashboard/${source}/${id}`}>
            <LayoutDashboard size={16} /> Open the dashboard
          </Link>
        </div>
      </>
    ),
  });
  return slides;
}

function PlanCol({ title, tone, items }: { title: string; tone: string; items: { name: string; why: string; change: string }[] }) {
  return (
    <div className={`plan-col ${tone}`}>
      <h3>{title}</h3>
      {items.map((i) => (
        <div className="plan-item" key={i.name}>
          <div className="plan-name">{i.name}</div>
          <div className="plan-change">{i.change}</div>
          <p>{i.why}</p>
        </div>
      ))}
    </div>
  );
}

export function StoryPage() {
  const { source = "demo", id = "" } = useParams();
  const state = useWrap(source, id);
  if (state.status !== "ready") return <Loading state={state} />;
  return <Story d={state.data.digest} r={state.data.recap} source={source} id={id} />;
}

function Story({ d, r, source, id }: { d: Digest; r: Recap; source: string; id: string }) {
  const slides = useMemo(() => buildSlides(d, r, source, id), [d, r, source, id]);
  const [i, setI] = useState(0);
  const nav = useNavigate();
  const go = useCallback((delta: number) => setI((x) => Math.max(0, Math.min(slides.length - 1, x + delta))), [slides.length]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight" || e.key === " ") go(1);
      if (e.key === "ArrowLeft") go(-1);
      if (e.key === "Escape") nav(`/dashboard/${source}/${id}`);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go, nav, source, id]);
  const slide = slides[i]!;
  return (
    <div className={`story tone-${slide.tone}`} style={{ "--accent": d.brand.accent } as CSSProperties} data-testid="story" data-slide={slide.id}>
      <div className="story-progress">
        {slides.map((s, k) => (
          <button key={s.id} aria-label={`Go to slide ${k + 1}`} className={k < i ? "done" : k === i ? "active" : ""} onClick={() => setI(k)} />
        ))}
      </div>
      <div className="story-top">
        <span className="story-brand">
          {d.brand.name} · {d.year}
          {d.source === "demo" && <em> · demo data</em>}
        </span>
        <Link to={`/dashboard/${source}/${id}`} className="icon-btn" aria-label="Close story">
          <X size={20} />
        </Link>
      </div>
      <section className="slide" key={slide.id}>
        {slide.body}
      </section>
      <div className="story-nav">
        <button className="icon-btn big" onClick={() => go(-1)} disabled={i === 0} aria-label="Previous slide">
          <ChevronLeft />
        </button>
        <span className="story-count">
          {i + 1} / {slides.length}
        </span>
        <button className="icon-btn big" onClick={() => go(1)} disabled={i === slides.length - 1} aria-label="Next slide" data-testid="next">
          <ChevronRight />
        </button>
      </div>
      {i === slides.length - 1 && (
        <p className="story-end">
          <Share2 size={14} /> Share it, or open the dashboard for every number.
        </p>
      )}
    </div>
  );
}
