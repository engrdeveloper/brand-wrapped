import { compact, money, MONTHS_LONG, pct } from "@shared/format";
import type { ShareSnapshot } from "@shared/share";
import { useEffect, useState, type CSSProperties } from "react";
import { Link, useParams } from "react-router-dom";
import { api } from "../api";
import { Thumb } from "../components/Art";
import { Layout } from "../components/Layout";

export function SharePage() {
  const { slug = "" } = useParams();
  const [snap, setSnap] = useState<ShareSnapshot | null>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    api
      .shared(slug)
      .then((r) => setSnap(r.snapshot))
      .catch((e: Error) => setErr(e.message));
  }, [slug]);
  useEffect(() => {
    if (snap) document.title = `${snap.brandName}'s ${snap.year} Wrapped`;
  }, [snap]);
  if (err)
    return (
      <Layout>
        <div className="center-box">
          <h2>{err}</h2>
          <Link className="btn" to="/demo">
            See a demo
          </Link>
        </div>
      </Layout>
    );
  if (!snap) return <Layout>{null}</Layout>;
  const s = snap.stats;
  return (
    <Layout>
      <article className="share-page" style={{ "--accent": snap.accent } as CSSProperties} data-testid="share-page">
        <p className="kicker">
          {snap.year} wrapped{snap.source === "demo" ? " · demo data" : ""}
        </p>
        <h1 className="hero-title">{snap.brandName}</h1>
        <p className="persona">{snap.persona}</p>
        <img className="card-preview" src={`/api/share/${slug}/card.png`} alt={`${snap.brandName} Wrapped card`} />
        <div className="stats-grid">
          <div className="stat">
            <div className="stat-value">{compact(s.results)}</div>
            <div className="stat-label">{snap.resultLabel}</div>
          </div>
          {s.roas ? (
            <div className="stat">
              <div className="stat-value">{s.roas.toFixed(1)}×</div>
              <div className="stat-label">return on ad spend</div>
            </div>
          ) : (
            s.cpr !== null && (
              <div className="stat">
                <div className="stat-value">{money(s.cpr, snap.currency)}</div>
                <div className="stat-label">per result</div>
              </div>
            )
          )}
          {s.spend !== null && (
            <div className="stat">
              <div className="stat-value">{money(s.spend, snap.currency, 0)}</div>
              <div className="stat-label">ad spend</div>
            </div>
          )}
          <div className="stat">
            <div className="stat-value">{compact(s.views)}</div>
            <div className="stat-label">views</div>
          </div>
          <div className="stat">
            <div className="stat-value">{pct(s.engagementRate)}</div>
            <div className="stat-label">organic engagement</div>
          </div>
          {s.bestMonth && (
            <div className="stat">
              <div className="stat-value">{MONTHS_LONG[s.bestMonth - 1]}</div>
              <div className="stat-label">best month</div>
            </div>
          )}
        </div>
        <blockquote>{snap.toast}</blockquote>
        <div className="grid-2">
          {snap.topAd && (
            <div className="card row">
              <Thumb art={snap.topAd.art} url={snap.topAd.thumbnailUrl} alt="Top ad" size={96} />
              <div>
                <p className="kicker">Top ad</p>
                <strong>{snap.topAd.label}</strong>
              </div>
            </div>
          )}
          {snap.topPost && (
            <div className="card row">
              <Thumb art={snap.topPost.art} url={snap.topPost.imageUrl} alt="Top post" size={96} />
              <div>
                <p className="kicker">Top {snap.topPost.platform} post</p>
                <span>{snap.topPost.caption}</span>
              </div>
            </div>
          )}
        </div>
        <div className="cta-row">
          <Link className="btn big" to="/connect">
            Wrap your brand's year
          </Link>
          <Link className="btn ghost big" to="/demo">
            See a demo
          </Link>
        </div>
      </article>
    </Layout>
  );
}
