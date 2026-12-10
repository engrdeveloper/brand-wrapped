import type { Digest } from "@shared/digest";
import type { Recap } from "@shared/recap";
import type { ShareSnapshot } from "@shared/share";

export interface WrapPayload {
  digest: Digest;
  recap: Recap;
}

async function json<T>(res: Response): Promise<T> {
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((body as { error?: string }).error ?? `Request failed (${res.status})`);
  return body as T;
}

export const api = {
  health: () => fetch("/api/health").then((r) => json<{ aiMode: string; metaConfigured: boolean }>(r)),
  demos: () => fetch("/api/demo").then((r) => json<{ brands: DemoBrand[] }>(r)),
  demo: (id: string) => fetch(`/api/demo/${id}`).then((r) => json<WrapPayload>(r)),
  wrap: (id: string) =>
    fetch(`/api/wraps/${id}`).then((r) => json<{ id: string; status: string; progress?: string; error?: string; digest?: Digest; recap?: Recap }>(r)),
  share: (body: { demo?: string; wrapId?: string; showSpend?: boolean }) =>
    fetch("/api/share", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }).then((r) =>
      json<{ slug: string; url: string }>(r),
    ),
  shared: (slug: string) => fetch(`/api/share/${slug}`).then((r) => json<{ snapshot: ShareSnapshot; createdAt: string }>(r)),
  metaStatus: () =>
    fetch("/api/meta/status").then((r) =>
      json<{ configured: boolean; connected: boolean; scopes: string[]; wraps?: { id: string; year: number; status: string; progress?: string; error?: string }[] }>(r),
    ),
  assets: () =>
    fetch("/api/meta/assets").then((r) =>
      json<{
        adAccounts: { id: string; name: string; currency: string }[];
        pages: { id: string; name: string; followers: number; instagram?: { id: string; username: string; followers: number } }[];
      }>(r),
    ),
  sync: (body: { adAccountId?: string; pageId?: string; instagramId?: string; year: number }) =>
    fetch("/api/meta/sync", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }).then((r) =>
      json<{ id: string }>(r),
    ),
  deleteMe: () => fetch("/api/me", { method: "DELETE" }).then((r) => json<{ deleted: boolean }>(r)),
  deletion: (code: string) => fetch(`/api/deletion/${code}`).then((r) => json<{ code: string; status: string; completed_at?: string }>(r)),
};

export interface DemoBrand {
  id: string;
  name: string;
  category: string;
  city: string;
  accent: string;
  emoji: string;
  handle: string;
}
