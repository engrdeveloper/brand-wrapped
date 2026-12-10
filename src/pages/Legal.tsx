import { APP_NAME, CONTACT_EMAIL, LEGAL_UPDATED } from "@shared/brand";
import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api } from "../api";
import { Layout } from "../components/Layout";

export function PrivacyPage() {
  return (
    <Layout>
      <article className="prose" data-testid="privacy">
        <h1>Privacy policy</h1>
        <p className="muted">Last updated {LEGAL_UPDATED}</p>
        <p>
          {APP_NAME} makes a year-in-review of a business's Meta ads and Facebook/Instagram posts. This page explains what we read, why, how long we keep it, and how to
          delete it.
        </p>
        <h2>What we read from Meta</h2>
        <p>Only after you log in with Facebook Login for Business and pick the assets to share. All access is read-only:</p>
        <ul>
          <li>Ad accounts you choose: campaigns, ad sets, ads, ad copy and thumbnails, daily results, and age/gender/placement breakdowns (ads_read).</li>
          <li>The list of Pages and ad accounts your business manages (business_management, pages_show_list).</li>
          <li>The Facebook Page you choose: posts, reactions, comments, shares, views and reach (pages_read_engagement, read_insights).</li>
          <li>The linked Instagram professional account: posts, likes, comments, views, reach, saves and shares (instagram_basic, instagram_manage_insights).</li>
        </ul>
        <p>We never post, publish, change ads, read private messages, or access personal profiles of your customers. Breakdowns are aggregated by Meta.</p>
        <h2>How we use it</h2>
        <ul>
          <li>To calculate your year-in-review and 2027 plan. All numbers are calculated in our code.</li>
          <li>
            To write commentary with AI: a summary of numbers, ad copy, captions and ad thumbnails can be sent to an AI model (OpenAI gpt-4.1-mini through Netlify AI
            Gateway). Your access token and Meta user ID are never sent. The model provider does not use this data for training under its API terms.
          </li>
          <li>We do not sell data, run ads with it, or share it with anyone else.</li>
        </ul>
        <h2>Storage and security</h2>
        <ul>
          <li>Your Meta access token is encrypted with AES-256-GCM before it is stored, and every API call is signed with appsecret_proof.</li>
          <li>Data is stored in a Postgres database (Netlify Database) and served over HTTPS.</li>
          <li>A login session cookie lasts 7 days.</li>
        </ul>
        <h2>Retention</h2>
        <p>
          Synced data and your token are kept until you delete them. If you don't use the app for 90 days, they are deleted automatically. Public share pages contain only the
          snapshot you chose to share (no audience data, no money-wasters, and no spend unless you opt in).
        </p>
        <h2>Deleting your data</h2>
        <p>
          Use “Disconnect and delete my data” on the <Link to="/connect">Connect</Link> page, remove {APP_NAME} in Facebook Settings → Business Integrations, or follow
          the steps on the <Link to="/data-deletion">data deletion page</Link>. Deletion removes your token, synced data, wraps and share links.
        </p>
        <h2>Contact</h2>
        <p>
          Questions or requests: <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
        </p>
      </article>
    </Layout>
  );
}

export function TermsPage() {
  return (
    <Layout>
      <article className="prose" data-testid="terms">
        <h1>Terms of service</h1>
        <p className="muted">Last updated {LEGAL_UPDATED}</p>
        <ul>
          <li>{APP_NAME} is provided as-is for informational purposes. It is not financial or advertising advice; check numbers in Meta Ads Manager before acting.</li>
          <li>You must have permission to read the ad accounts, Pages and Instagram accounts you connect.</li>
          <li>AI-written commentary can be wrong. Numbers come from Meta's APIs and may differ from Ads Manager because of attribution settings and data delays.</li>
          <li>Don't use the service to break Meta's Platform Terms or anyone's rights. We can suspend access that does.</li>
          <li>
            {APP_NAME} is not affiliated with, endorsed or sponsored by Meta Platforms, Inc. Facebook and Instagram are trademarks of Meta Platforms, Inc.
          </li>
          <li>
            Contact: <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
          </li>
        </ul>
      </article>
    </Layout>
  );
}

export function DataDeletionPage() {
  const [params] = useSearchParams();
  const code = params.get("code");
  const [status, setStatus] = useState<string | null>(null);
  useEffect(() => {
    if (code)
      api
        .deletion(code)
        .then((r) => setStatus(r.status))
        .catch(() => setStatus("unknown"));
  }, [code]);
  return (
    <Layout>
      <article className="prose" data-testid="data-deletion">
        <h1>Data deletion</h1>
        {params.get("deleted") && <p className="ok">Done. Your connection, token, wraps and share links were deleted.</p>}
        {code && (
          <p className={status === "completed" ? "ok" : ""}>
            Request <code>{code}</code>: {status === null ? "checking…" : status === "completed" ? "completed. All your data was deleted." : status}
          </p>
        )}
        <h2>Three ways to delete everything</h2>
        <ol>
          <li>
            On the <Link to="/connect">Connect</Link> page, choose <strong>Disconnect and delete my data</strong>. It happens immediately.
          </li>
          <li>
            In Facebook, go to Settings & privacy → Settings → Business Integrations (or Apps and Websites), select {APP_NAME} and choose <strong>Remove</strong>. Meta
            notifies us and we delete your data automatically. You'll get a confirmation code you can check on this page.
          </li>
          <li>
            Email <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a> from the address linked to your account. We reply within 30 days.
          </li>
        </ol>
        <p>Deletion removes your encrypted access token, all synced ad and post data, generated wraps and AI text, and every share link you created.</p>
      </article>
    </Layout>
  );
}
