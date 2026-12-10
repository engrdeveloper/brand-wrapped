// Minimal Graph API client: appsecret_proof on every call, cursor paging,
// multi-ID batching, and backoff on Meta's rate-limit error codes.
// Rate limits: https://developers.facebook.com/docs/graph-api/overview/rate-limiting
import { appSecretProof } from "../crypto.ts";

export const GRAPH_HOST = "https://graph.facebook.com";

export class GraphError extends Error {
  code: number | undefined;
  subcode: number | undefined;
  status: number;
  fbtraceId?: string;
  constructor(message: string, code: number | undefined, subcode: number | undefined, status: number, fbtraceId?: string) {
    super(message);
    this.code = code;
    this.subcode = subcode;
    this.status = status;
    this.fbtraceId = fbtraceId;
  }
  get isRateLimit() {
    const c = this.code ?? 0;
    return c === 4 || c === 17 || c === 32 || c === 613 || (c >= 80000 && c <= 80014);
  }
  get isAuth() {
    return this.code === 190 || this.code === 102;
  }
}

export interface GraphOptions {
  token: string;
  appSecret: string;
  version: string;
  fetchImpl?: typeof fetch;
  maxCalls?: number;
  sleep?: (ms: number) => Promise<void>;
}

type Params = Record<string, string | number | boolean | undefined | object>;

export class Graph {
  calls = 0;
  lastUsage: Record<string, unknown> = {};
  private fetchImpl: typeof fetch;
  private sleep: (ms: number) => Promise<void>;
  private opts: GraphOptions;
  constructor(opts: GraphOptions) {
    this.opts = opts;
    this.fetchImpl = opts.fetchImpl ?? fetch;
    this.sleep = opts.sleep ?? ((ms) => new Promise((r) => setTimeout(r, ms)));
  }

  url(path: string, params: Params = {}, token = this.opts.token): string {
    const u = path.startsWith("http") ? new URL(path) : new URL(`${GRAPH_HOST}/${this.opts.version}/${path.replace(/^\//, "")}`);
    for (const [k, v] of Object.entries(params)) {
      if (v === undefined) continue;
      u.searchParams.set(k, typeof v === "object" ? JSON.stringify(v) : String(v));
    }
    u.searchParams.set("access_token", token);
    u.searchParams.set("appsecret_proof", appSecretProof(token, this.opts.appSecret));
    return u.toString();
  }

  async request<T = Record<string, unknown>>(method: "GET" | "POST", path: string, params: Params = {}, token?: string): Promise<T> {
    for (let attempt = 0; ; attempt++) {
      if (this.opts.maxCalls && this.calls >= this.opts.maxCalls) throw new GraphError("Sync call budget reached", undefined, undefined, 429);
      this.calls++;
      const res = await this.fetchImpl(this.url(path, params, token), { method });
      this.readUsage(res.headers);
      const body = (await res.json().catch(() => ({}))) as Record<string, unknown>;
      if (res.ok && !body.error) {
        await this.throttleIfHot();
        return body as T;
      }
      const e = (body.error ?? {}) as { message?: string; code?: number; error_subcode?: number; fbtrace_id?: string };
      const err = new GraphError(e.message ?? `Graph ${res.status}`, e.code, e.error_subcode, res.status, e.fbtrace_id);
      if (err.isRateLimit && attempt < 3) {
        await this.sleep(Math.min(60_000, 2_000 * 2 ** attempt));
        continue;
      }
      throw err;
    }
  }

  get<T = Record<string, unknown>>(path: string, params: Params = {}, token?: string) {
    return this.request<T>("GET", path, params, token);
  }

  async all<T>(path: string, params: Params = {}, opts: { token?: string; max?: number; stop?: (item: T) => boolean } = {}): Promise<T[]> {
    const out: T[] = [];
    let next: string | undefined;
    let page = await this.get<{ data?: T[]; paging?: { next?: string } }>(path, params, opts.token);
    for (;;) {
      for (const item of page.data ?? []) {
        if (opts.stop?.(item)) return out;
        out.push(item);
        if (opts.max && out.length >= opts.max) return out;
      }
      next = page.paging?.next;
      if (!next) return out;
      // paging.next already carries the token; rebuild it so appsecret_proof stays attached.
      const u = new URL(next);
      const p: Params = {};
      u.searchParams.forEach((v, k) => {
        if (k !== "access_token" && k !== "appsecret_proof") p[k] = v;
      });
      page = await this.get(`${u.origin}${u.pathname}`, p, opts.token);
    }
  }

  // Multi-ID read: GET /?ids=a,b,c&fields=... Each ID counts as one call against rate limits.
  async byIds<T>(ids: string[], fields: string, token?: string, chunk = 50): Promise<Record<string, T>> {
    const out: Record<string, T> = {};
    for (let i = 0; i < ids.length; i += chunk) {
      const part = ids.slice(i, i + chunk);
      const res = await this.get<Record<string, T>>("", { ids: part.join(","), fields }, token);
      Object.assign(out, res);
    }
    return out;
  }

  private readUsage(headers: Headers) {
    for (const h of ["x-business-use-case-usage", "x-app-usage", "x-ad-account-usage"]) {
      const v = headers.get(h);
      if (v) {
        try {
          this.lastUsage[h] = JSON.parse(v);
        } catch {
          /* ignore malformed header */
        }
      }
    }
  }

  // Highest usage percentage reported in any usage header.
  usagePct(): number {
    let max = 0;
    const visit = (v: unknown) => {
      if (!v || typeof v !== "object") return;
      for (const [k, x] of Object.entries(v as Record<string, unknown>)) {
        if (typeof x === "number" && /call_count|total_cputime|total_time|acc_id_util_pct/.test(k)) max = Math.max(max, x);
        else visit(x);
      }
    };
    visit(this.lastUsage);
    return max;
  }

  private async throttleIfHot() {
    const pct = this.usagePct();
    if (pct >= 90) await this.sleep(30_000);
    else if (pct >= 75) await this.sleep(3_000);
  }
}
