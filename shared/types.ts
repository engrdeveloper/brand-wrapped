// One normalized shape for both demo data and synced Meta data.
// The digest and every screen read only this shape, so demo mode and live mode
// go through the same code.

export type Currency = "EUR" | "USD" | "GBP";

export type ResultKind = "purchase" | "lead" | "messaging" | "link_click";

export interface Campaign {
  id: string;
  name: string;
  objective: string; // Meta objective, e.g. OUTCOME_SALES
  status: "ACTIVE" | "PAUSED" | "ARCHIVED";
}

export interface AdSet {
  id: string;
  campaignId: string;
  name: string;
  audience: string; // short human label, e.g. "Lookalike 1% – buyers"
  optimization: string;
}

export interface Creative {
  // Fields mirror /adcreatives: body, title, thumbnail_url, call_to_action_type, object_type.
  body: string;
  title: string;
  cta: string;
  format: "image" | "video" | "carousel" | "reel";
  thumbnailUrl?: string; // live data: Meta thumbnail_url (expires). Demo: absent, art is generated.
  art?: CreativeArt; // demo only: drawing instructions for the placeholder
}

export interface CreativeArt {
  palette: [string, string, string];
  motif: "cup" | "bottle" | "dumbbell" | "croissant" | "drop" | "flame" | "leaf" | "star";
  layout: "center" | "split" | "ugc" | "type";
  label: string;
}

export interface Ad {
  id: string;
  adSetId: string;
  campaignId: string;
  name: string;
  creative: Creative;
  createdTime: string; // ISO
}

// One row per ad per day (Insights: level=ad, time_increment=1).
export interface AdDay {
  adId: string;
  date: string; // YYYY-MM-DD
  spend: number;
  impressions: number;
  reach: number;
  clicks: number; // inline_link_clicks
  results: number; // the account's primary result action
  value: number; // purchase value (action_values), 0 when not tracked
  videoP25?: number;
  videoPlays?: number;
}

// Year totals by audience slice, per ad set (Insights breakdowns).
export interface BreakdownRow {
  adSetId: string;
  dimension: "age_gender" | "placement";
  key: string; // e.g. "25-34|female" or "instagram|reels"
  spend: number;
  impressions: number;
  results: number;
}

export interface OrganicPost {
  id: string;
  platform: "facebook" | "instagram";
  type: "photo" | "video" | "reel" | "carousel" | "link" | "text" | "story";
  createdTime: string; // ISO, local time of the brand
  caption: string;
  permalink?: string;
  topic: string; // demo: authored; live: inferred
  views: number; // FB post_media_view / IG views
  reach: number; // FB post_total_media_view_unique / IG reach
  likes: number; // FB reactions total / IG like_count
  comments: number;
  shares: number;
  saves: number; // IG saved; 0 on FB
  boosted?: boolean;
  art?: CreativeArt;
  imageUrl?: string;
}

export interface AccountRef {
  kind: "ad_account" | "page" | "instagram";
  id: string;
  name: string;
}

export interface Dataset {
  source: "demo" | "meta";
  brand: {
    id: string;
    name: string;
    handle: string;
    category: string;
    city: string;
    currency: Currency;
    resultKind: ResultKind;
    resultLabel: string; // "orders", "trial sign-ups", "bookings via DM"
    accent: string;
    emoji: string;
  };
  year: number;
  accounts: AccountRef[];
  campaigns: Campaign[];
  adSets: AdSet[];
  ads: Ad[];
  adDays: AdDay[];
  breakdowns: BreakdownRow[];
  posts: OrganicPost[];
  // Unique people reached by ads over the year (account-level Insights with a yearly
  // time_range; reach is not additive across days, so it is stored separately).
  adsYearReach: number;
  // Start-of-year counts are null when Meta has no history for them (IG keeps ~30 days of follower_count).
  followers: { facebook: number; instagram: number; facebookStart: number | null; instagramStart: number | null };
  notes: string[]; // caveats shown to the user (e.g. "Reels interactions are missing from FB Page Insights")
}
