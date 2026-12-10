import { Check, Loader2, Lock, Trash2 } from "lucide-react";
import { Facebook } from "../components/Icons";
import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { api } from "../api";
import { Layout } from "../components/Layout";

type Status = Awaited<ReturnType<typeof api.metaStatus>>;
type Assets = Awaited<ReturnType<typeof api.assets>>;

const ERRORS: Record<string, string> = {
  not_configured: "Meta login isn't switched on for this site yet. Try the demo instead.",
  state: "That login link expired. Please try again.",
  exchange: "Meta didn't accept the login. Please try again.",
  access_denied: "You cancelled the Facebook login.",
};

export function ConnectPage() {
  const [status, setStatus] = useState<Status | null>(null);
  const [assets, setAssets] = useState<Assets | null>(null);
  const [pick, setPick] = useState<{ adAccountId?: string; pageId?: string; instagramId?: string }>({});
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const error = params.get("error");

  useEffect(() => {
    api.metaStatus().then(setStatus).catch(() => setStatus({ configured: false, connected: false, scopes: [] }));
  }, []);
  useEffect(() => {
    if (status?.connected) api.assets().then(setAssets).catch((e: Error) => setErr(e.message));
  }, [status?.connected]);

  const start = async () => {
    setBusy(true);
    setErr(null);
    try {
      const { id } = await api.sync({ ...pick, year: 2026 });
      navigate(`/wrap/live/${id}`);
    } catch (e) {
      setErr((e as Error).message);
      setBusy(false);
    }
  };

  return (
    <Layout>
      <section className="hero small">
        <p className="kicker">Connect Meta</p>
        <h1 className="hero-title">Wrap your real year.</h1>
        <p className="hero-sub">Log in with Facebook Login for Business and pick the ad account, Page and Instagram account to include. Read-only.</p>
      </section>
      {error && <p className="error">{ERRORS[error] ?? `Login failed: ${error}`}</p>}
      {!status && <Loader2 className="spin" />}
      {status && !status.configured && (
        <div className="card" data-testid="connect-disabled">
          <h3>
            <Lock size={18} /> Meta login is in testing
          </h3>
          <p>
            Until Meta approves this app, only accounts added as testers can connect. Everyone else can explore the full product with the{" "}
            <Link to="/demo">demo brands</Link>.
          </p>
          <PermissionList scopes={status.scopes} />
        </div>
      )}
      {status?.configured && !status.connected && (
        <div className="card">
          <a className="btn fb big" href="/api/meta/login" data-testid="fb-login">
            <Facebook size={18} /> Continue with Facebook
          </a>
          <PermissionList scopes={status.scopes} />
        </div>
      )}
      {status?.connected && (
        <div className="card">
          <h3>Choose what to wrap</h3>
          {!assets && <Loader2 className="spin" />}
          {assets && (
            <div className="pick-grid">
              <label>
                Ad account
                <select value={pick.adAccountId ?? ""} onChange={(e) => setPick({ ...pick, adAccountId: e.target.value || undefined })}>
                  <option value="">None</option>
                  {assets.adAccounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} ({a.currency})
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Facebook Page
                <select
                  value={pick.pageId ?? ""}
                  onChange={(e) => {
                    const page = assets.pages.find((p) => p.id === e.target.value);
                    setPick({ ...pick, pageId: e.target.value || undefined, instagramId: page?.instagram?.id });
                  }}
                >
                  <option value="">None</option>
                  {assets.pages.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                      {p.instagram ? ` + @${p.instagram.username}` : ""}
                    </option>
                  ))}
                </select>
              </label>
              <button className="btn big" onClick={start} disabled={busy || (!pick.adAccountId && !pick.pageId)}>
                {busy ? <Loader2 className="spin" size={16} /> : <Check size={16} />} Wrap my 2026
              </button>
            </div>
          )}
          {status.wraps && status.wraps.length > 0 && (
            <>
              <h4>Your wraps</h4>
              <ul>
                {status.wraps.map((w) => (
                  <li key={w.id}>
                    <Link to={`/dashboard/live/${w.id}`}>
                      {w.year} · {w.status}
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          )}
          <button
            className="btn ghost small danger"
            onClick={async () => {
              if (!confirm("Delete your connection, token, wraps and share links?")) return;
              await api.deleteMe();
              location.href = "/data-deletion?deleted=1";
            }}
          >
            <Trash2 size={14} /> Disconnect and delete my data
          </button>
        </div>
      )}
      {err && <p className="error">{err}</p>}
    </Layout>
  );
}

const WHY: Record<string, string> = {
  ads_read: "Read ad results, creatives and audience breakdowns",
  business_management: "See the ad accounts and Pages your business owns",
  pages_show_list: "List the Pages you manage",
  pages_read_engagement: "Read your Page posts and their reactions",
  read_insights: "Read Page and post insights (views, reach)",
  instagram_basic: "Read your Instagram professional account and posts",
  instagram_manage_insights: "Read Instagram post insights (views, reach, saves)",
};

function PermissionList({ scopes }: { scopes: string[] }) {
  return (
    <ul className="perm-list">
      {scopes.map((s) => (
        <li key={s}>
          <code>{s}</code> {WHY[s] ?? ""}
        </li>
      ))}
    </ul>
  );
}
