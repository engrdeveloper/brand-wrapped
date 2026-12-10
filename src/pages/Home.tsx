import { APP_NAME } from "@shared/brand";
import { ArrowRight, BarChart3, Flame, Image, Megaphone, Share2, Sparkles, Users } from "lucide-react";
import { useEffect, useState, type CSSProperties } from "react";
import { Link } from "react-router-dom";
import { api, type DemoBrand } from "../api";
import { Layout } from "../components/Layout";

export function DemoCards() {
  const [brands, setBrands] = useState<DemoBrand[]>([]);
  useEffect(() => {
    api.demos().then((r) => setBrands(r.brands)).catch(() => setBrands([]));
  }, []);
  return (
    <div className="demo-cards">
      {brands.map((b) => (
        <div className="demo-card" key={b.id} style={{ "--accent": b.accent } as CSSProperties} data-testid={`demo-${b.id}`}>
          <div className="demo-emoji">{b.emoji}</div>
          <h3>{b.name}</h3>
          <p className="muted">
            {b.category} · {b.city}
          </p>
          <div className="demo-actions">
            <Link className="btn" to={`/wrap/demo/${b.id}`}>
              Play the story <ArrowRight size={16} />
            </Link>
            <Link className="btn ghost" to={`/dashboard/demo/${b.id}`}>
              Dashboard
            </Link>
          </div>
        </div>
      ))}
    </div>
  );
}

export function Home() {
  return (
    <Layout>
      <section className="hero">
        <p className="kicker">For brands and advertisers on Facebook & Instagram</p>
        <h1 className="hero-title">
          Your 2026 on Meta, <em>wrapped.</em>
        </h1>
        <p className="hero-sub">
          Connect your Meta ad account, Facebook Page and Instagram. {APP_NAME} turns a year of ads and posts into a story: what your money bought, the 5 ads that
          worked and the 5 that wasted it, the hooks and audiences that won, your best posts, and a 2027 budget plan.
        </p>
        <div className="cta-row">
          <Link className="btn big" to="/demo" data-testid="cta-demo">
            Try the demo <ArrowRight size={18} />
          </Link>
          <Link className="btn ghost big" to="/connect">
            Connect Meta
          </Link>
        </div>
      </section>
      <section>
        <h2 className="section-title">Pick a demo brand</h2>
        <DemoCards />
      </section>
      <section className="features">
        {[
          [Megaphone, "Spend, results, trend", "Total spend, what it bought, and your cost per result month by month."],
          [BarChart3, "Top 5 and bottom 5", "Your best ads, and the 5 money-wasters with how much they cost you above average."],
          [Image, "Creatives & hooks", "AI reads your ad copy and thumbnails and tells you which styles and opening lines won."],
          [Users, "Audiences", "Ages, genders and placements ranked by cost per result."],
          [Sparkles, "Organic", "Top Facebook and Instagram posts, posting habits, and what content worked."],
          [Flame, "Roast & toast", "A funny, honest recap, and a 2027 plan: scale, stop, test next."],
          [Share2, "Share card", "A public page and an image card that never shows your money-wasters."],
        ].map(([Icon, title, text]) => {
          const I = Icon as typeof Megaphone;
          return (
            <div className="feature" key={title as string}>
              <I size={22} />
              <h3>{title as string}</h3>
              <p>{text as string}</p>
            </div>
          );
        })}
      </section>
      <section className="how">
        <h2 className="section-title">How it works</h2>
        <ol>
          <li>
            <strong>Log in with Facebook Login for Business.</strong> You choose which ad accounts, Pages and Instagram accounts to share. We ask for read-only access.
          </li>
          <li>
            <strong>We pull your year.</strong> Daily ad results, creatives, audience breakdowns, and post metrics from the Marketing API and Graph API.
          </li>
          <li>
            <strong>Code does the maths, AI writes the words.</strong> Every number comes from your data. AI only adds the commentary, and never sees your login.
          </li>
        </ol>
        <p className="muted small">
          Your access token is encrypted at rest (AES-256-GCM). Delete everything at any time from the <Link to="/data-deletion">data deletion</Link> page or by removing
          the app in Facebook settings.
        </p>
      </section>
    </Layout>
  );
}

export function DemoPage() {
  return (
    <Layout>
      <section className="hero small">
        <p className="kicker">Demo mode</p>
        <h1 className="hero-title">Pick a brand. Every number is made up, the product is real.</h1>
        <p className="hero-sub">Three fictional brands with a full year of campaigns, ads, creatives, daily results, and Facebook and Instagram posts.</p>
      </section>
      <DemoCards />
    </Layout>
  );
}
