import { Check, Copy, Share2 } from "lucide-react";
import { useState } from "react";
import { api } from "../api";

export function ShareButton({ source, id, showSpend }: { source: string; id: string; showSpend?: boolean }) {
  const [url, setUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const make = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await api.share(source === "demo" ? { demo: id } : { wrapId: id, showSpend });
      setUrl(`${location.origin}${res.url}`);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  if (url)
    return (
      <div className="share-done" data-testid="share-link">
        <a href={url} target="_blank" rel="noreferrer">
          {url.replace(/^https?:\/\//, "")}
        </a>
        <button
          className="btn small"
          onClick={() => {
            void navigator.clipboard?.writeText(url).catch(() => undefined);
            setCopied(true);
          }}
        >
          {copied ? <Check size={14} /> : <Copy size={14} />} {copied ? "Copied" : "Copy"}
        </button>
      </div>
    );
  return (
    <>
      <button className="btn" onClick={make} disabled={busy} data-testid="share">
        <Share2 size={16} /> {busy ? "Making your link…" : "Create share link"}
      </button>
      {error && <p className="error">{error}</p>}
    </>
  );
}
