// Authored demo brands. Every number in demo mode comes from these specs plus a
// seeded PRNG, so the story is stable: same winners, same money-wasters, every run.
import type { CreativeArt, Currency, ResultKind } from "./types.ts";

export interface AdSpec {
  name: string;
  body: string;
  title: string;
  cta: string;
  format: "image" | "video" | "carousel" | "reel";
  layout: CreativeArt["layout"];
  label: string;
  q: number; // cost-per-result multiplier; < 1 is better than the ad set average
  ctr: number; // link click-through rate
  startShift?: number; // days after campaign start
  stopAfter?: number; // days the ad ran before being switched off
}

export interface AdSetSpec {
  name: string;
  audience: string;
  cpr: number; // cost-per-result multiplier for the whole ad set
  cpm: number; // CPM multiplier
  skew: { young?: number; old?: number; female?: number; reels?: number; an?: number };
  ads: AdSpec[];
}

export interface CampaignSpec {
  name: string;
  objective: string;
  start: string; // MM-DD
  end: string; // MM-DD
  daily: number; // daily budget in brand currency
  status: "ACTIVE" | "PAUSED" | "ARCHIVED";
  adSets: AdSetSpec[];
}

export interface TopicSpec {
  topic: string;
  weight: number;
  perf: number;
  captions: string[];
}

export interface BrandSpec {
  id: string;
  seed: number;
  name: string;
  handle: string;
  category: string;
  city: string;
  currency: Currency;
  resultKind: ResultKind;
  resultLabel: string;
  accent: string;
  emoji: string;
  palette: [string, string, string][];
  motifs: CreativeArt["motif"][];
  baseCpr: number;
  baseCpm: number;
  aov: number;
  season: number[]; // 12 months, multiplies spend
  efficiency: number[]; // 12 months, multiplies cost per result
  campaigns: CampaignSpec[];
  organic: {
    fbPerWeek: number;
    igPerWeek: number;
    hours: number[]; // favourite posting hours
    days: number[]; // favourite weekdays, 0 = Sunday
    fbFollowers: [number, number];
    igFollowers: [number, number];
    fbReach: number;
    igReach: number;
    topics: TopicSpec[];
    quietMonths?: number[];
  };
}

export const DEMO_BRANDS: BrandSpec[] = [
  {
    id: "lumiere",
    seed: 1101,
    name: "Café Lumière",
    handle: "@cafelumiere.lyon",
    category: "Café & bakery",
    city: "Lyon",
    currency: "EUR",
    resultKind: "messaging",
    resultLabel: "table bookings via DM",
    accent: "#E8743B",
    emoji: "☕",
    palette: [
      ["#F6E7D2", "#C8743E", "#3B2418"],
      ["#FBEAE0", "#E8743B", "#2E1A12"],
      ["#EADFCB", "#8C5A3C", "#1F1410"],
      ["#F3D9C4", "#B5482A", "#2A1610"],
    ],
    motifs: ["cup", "croissant", "leaf", "star"],
    baseCpr: 3.4,
    baseCpm: 6.2,
    aov: 0,
    season: [0.7, 1.15, 0.8, 0.85, 1.0, 0.9, 0.6, 0.55, 1.05, 1.2, 1.1, 1.45],
    efficiency: [1.1, 0.85, 1.0, 1.0, 0.95, 1.05, 1.25, 1.3, 0.95, 0.85, 0.95, 0.9],
    campaigns: [
      {
        name: "Always-on | Brunch bookings",
        objective: "OUTCOME_ENGAGEMENT",
        start: "01-06",
        end: "12-31",
        daily: 14,
        status: "ACTIVE",
        adSets: [
          {
            name: "Lyon 3km | 25-45",
            audience: "Within 3 km of the café, 25–45",
            cpr: 0.9,
            cpm: 1,
            skew: { young: 1.1, female: 1.2, reels: 1.1 },
            ads: [
              {
                name: "Brunch | Sunday table POV",
                body: "POV: you finally got the window table on a Sunday. 🥐☕ Brunch is served 9–15h, DM us to book yours.",
                title: "Book Sunday brunch",
                cta: "MESSAGE_PAGE",
                format: "reel",
                layout: "ugc",
                label: "Sunday POV",
                q: 0.62,
                ctr: 0.021,
              },
              {
                name: "Brunch | Menu flat lay",
                body: "Our full brunch menu, all made in-house every morning. Reserve by DM.",
                title: "The brunch menu",
                cta: "MESSAGE_PAGE",
                format: "image",
                layout: "center",
                label: "Menu flat lay",
                q: 1.18,
                ctr: 0.011,
              },
              {
                name: "Brunch | 3 things regulars order",
                body: "3 things our regulars order every single time (number 2 sells out by 11h). Save your table by DM.",
                title: "What regulars order",
                cta: "MESSAGE_PAGE",
                format: "carousel",
                layout: "split",
                label: "3 regulars' picks",
                q: 0.74,
                ctr: 0.018,
              },
            ],
          },
          {
            name: "Lyon city | Interests: Foodies",
            audience: "Lyon, interests: brunch, food blogs",
            cpr: 1.25,
            cpm: 1.15,
            skew: { young: 1.3, female: 1.1, an: 1.3 },
            ads: [
              {
                name: "Foodies | Croissant pull",
                body: "Listen to that crunch. 72 layers, 3 days of work. Come taste it this weekend.",
                title: "72 layers",
                cta: "MESSAGE_PAGE",
                format: "video",
                layout: "center",
                label: "Croissant pull",
                q: 0.95,
                ctr: 0.016,
              },
              {
                name: "Foodies | Generic welcome",
                body: "Welcome to Café Lumière. Coffee, pastries and a warm welcome in the heart of Lyon.",
                title: "Café Lumière",
                cta: "MESSAGE_PAGE",
                format: "image",
                layout: "type",
                label: "Generic welcome",
                q: 2.4,
                ctr: 0.006,
              },
            ],
          },
        ],
      },
      {
        name: "Seasonal | Valentine's tasting menu",
        objective: "OUTCOME_ENGAGEMENT",
        start: "01-28",
        end: "02-14",
        daily: 30,
        status: "ARCHIVED",
        adSets: [
          {
            name: "Couples 25-40 | Lyon",
            audience: "Lyon, 25–40, engaged / in a relationship",
            cpr: 0.7,
            cpm: 1.2,
            skew: { female: 1.15, reels: 1.2 },
            ads: [
              {
                name: "Valentine | Only 14 tables",
                body: "Only 14 tables for Valentine's evening. 5 courses, candlelight, our pastry chef's heart tart. DM to grab one before they're gone.",
                title: "14 tables. One night.",
                cta: "MESSAGE_PAGE",
                format: "image",
                layout: "split",
                label: "Only 14 tables",
                q: 0.55,
                ctr: 0.024,
              },
              {
                name: "Valentine | Heart tart close-up",
                body: "Made for two. Our Valentine's heart tart is back for one night only.",
                title: "Heart tart",
                cta: "MESSAGE_PAGE",
                format: "reel",
                layout: "center",
                label: "Heart tart",
                q: 0.85,
                ctr: 0.017,
              },
            ],
          },
        ],
      },
      {
        name: "Boost | Summer terrace post",
        objective: "OUTCOME_AWARENESS",
        start: "06-10",
        end: "08-25",
        daily: 9,
        status: "ARCHIVED",
        adSets: [
          {
            name: "Boost | Lyon + 40km",
            audience: "Lyon + 40 km, 18–65+ (boost defaults)",
            cpr: 2.3,
            cpm: 0.75,
            skew: { old: 1.4, an: 2.0 },
            ads: [
              {
                name: "Boosted post | Terrace is open",
                body: "The terrace is open! ☀️ Come and enjoy the sunshine with us.",
                title: "Terrace is open",
                cta: "LEARN_MORE",
                format: "image",
                layout: "type",
                label: "Terrace is open",
                q: 1.6,
                ctr: 0.004,
              },
            ],
          },
        ],
      },
      {
        name: "Seasonal | Autumn menu + pumpkin latte",
        objective: "OUTCOME_ENGAGEMENT",
        start: "09-15",
        end: "11-20",
        daily: 18,
        status: "ARCHIVED",
        adSets: [
          {
            name: "Lyon 3km | Past engagers",
            audience: "People who messaged or engaged in the last 365 days",
            cpr: 0.65,
            cpm: 1.35,
            skew: { female: 1.25, reels: 1.15 },
            ads: [
              {
                name: "Autumn | Is it pumpkin season yet?",
                body: "Is it pumpkin season yet? 🎃 Yes. The spiced pumpkin latte is back, and so is the pecan bun. DM to book a cosy corner.",
                title: "Pumpkin season",
                cta: "MESSAGE_PAGE",
                format: "reel",
                layout: "ugc",
                label: "Pumpkin season?",
                q: 0.6,
                ctr: 0.022,
              },
              {
                name: "Autumn | New menu announcement",
                body: "Our new autumn menu is here. Discover seasonal dishes made with local produce.",
                title: "New autumn menu",
                cta: "MESSAGE_PAGE",
                format: "image",
                layout: "center",
                label: "Autumn menu",
                q: 1.35,
                ctr: 0.009,
              },
            ],
          },
        ],
      },
      {
        name: "Seasonal | Christmas bûche pre-orders",
        objective: "OUTCOME_ENGAGEMENT",
        start: "11-25",
        end: "12-23",
        daily: 26,
        status: "ACTIVE",
        adSets: [
          {
            name: "Lyon 10km | 28-60",
            audience: "Within 10 km, 28–60",
            cpr: 0.85,
            cpm: 1.25,
            skew: { old: 1.25, female: 1.1 },
            ads: [
              {
                name: "Christmas | 120 bûches, then we stop",
                body: "We bake 120 bûches de Noël. Then we stop. Pre-order yours by DM: chestnut, chocolate-praline or yuzu.",
                title: "120 bûches only",
                cta: "MESSAGE_PAGE",
                format: "carousel",
                layout: "split",
                label: "120 bûches only",
                q: 0.58,
                ctr: 0.026,
              },
              {
                name: "Christmas | Festive greetings",
                body: "Merry Christmas from all of us at Café Lumière! 🎄",
                title: "Joyeux Noël",
                cta: "MESSAGE_PAGE",
                format: "image",
                layout: "type",
                label: "Festive greetings",
                q: 2.9,
                ctr: 0.005,
              },
            ],
          },
        ],
      },
    ],
    organic: {
      fbPerWeek: 2.2,
      igPerWeek: 4.5,
      hours: [8, 9, 12, 17],
      days: [2, 4, 6],
      fbFollowers: [3120, 3480],
      igFollowers: [8900, 12750],
      fbReach: 900,
      igReach: 1500,
      topics: [
        {
          topic: "Behind the counter",
          weight: 3,
          perf: 1.5,
          captions: [
            "5:40am. The first croissants of the day, before anyone else is awake.",
            "Lamination day: 3 days, 72 layers, one very tired pastry chef.",
            "Meet Inès, who has made every cinnamon bun since 2021.",
          ],
        },
        {
          topic: "Menu & specials",
          weight: 3,
          perf: 0.9,
          captions: [
            "This week's special: pear, blue cheese and walnut tartine.",
            "New on the menu: matcha-yuzu cruffin. Available until it sells out.",
            "Soup of the day: roasted carrot, ginger, coconut.",
          ],
        },
        {
          topic: "Customer moments",
          weight: 2,
          perf: 1.25,
          captions: [
            "When the regulars bring their regulars. Thank you for 4 years, Lyon.",
            "Spotted: the cutest brunch date on table 6.",
            "Your photos of the week, thank you for tagging us!",
          ],
        },
        {
          topic: "Opening hours & notices",
          weight: 2,
          perf: 0.45,
          captions: [
            "Reminder: we're closed Monday for a private event.",
            "Holiday opening hours below.",
            "We're hiring a weekend barista. Send us a DM.",
          ],
        },
        {
          topic: "Latte art",
          weight: 2,
          perf: 1.1,
          captions: [
            "Rate this tulip from 1 to 10.",
            "Oat milk, double shot, one wobbly swan.",
            "Latte art fails of the week (we tried).",
          ],
        },
      ],
      quietMonths: [7],
    },
  },
  {
    id: "dewdrop",
    seed: 2202,
    name: "Dewdrop Skin",
    handle: "@dewdrop.skin",
    category: "DTC skincare",
    city: "Austin",
    currency: "USD",
    resultKind: "purchase",
    resultLabel: "orders",
    accent: "#7B61FF",
    emoji: "💧",
    palette: [
      ["#EEF0FF", "#7B61FF", "#1C1640"],
      ["#E7F6F2", "#2FA58A", "#10302A"],
      ["#FFF1EC", "#F07A5A", "#3A1A12"],
      ["#F4F0FF", "#B19CFF", "#231A4A"],
    ],
    motifs: ["drop", "bottle", "leaf", "star"],
    baseCpr: 31,
    baseCpm: 14,
    aov: 58,
    season: [0.85, 0.8, 0.9, 0.95, 1.1, 0.9, 0.85, 0.9, 1.0, 1.05, 1.9, 1.35],
    efficiency: [1.05, 1.0, 0.95, 0.95, 0.9, 1.05, 1.1, 1.05, 1.0, 1.0, 0.8, 0.95],
    campaigns: [
      {
        name: "ASC | Advantage+ Sales – evergreen",
        objective: "OUTCOME_SALES",
        start: "01-01",
        end: "12-31",
        daily: 260,
        status: "ACTIVE",
        adSets: [
          {
            name: "Advantage+ audience | US",
            audience: "Advantage+ audience, US (broad)",
            cpr: 0.82,
            cpm: 1,
            skew: { young: 1.05, female: 1.35, reels: 1.25 },
            ads: [
              {
                name: "UGC | POV: my skin after 14 days",
                body: "POV: day 14 of the Dew Serum and my makeup artist asked what I changed. 💧 No filter, no ring light.",
                title: "Day 14, no filter",
                cta: "SHOP_NOW",
                format: "reel",
                layout: "ugc",
                label: "Day 14, no filter",
                q: 0.58,
                ctr: 0.019,
              },
              {
                name: "UGC | Derm nurse reacts",
                body: "A dermatology nurse reads our ingredient list out loud. Her reaction at 0:09 says it all.",
                title: "Derm nurse reacts",
                cta: "SHOP_NOW",
                format: "reel",
                layout: "ugc",
                label: "Derm nurse reacts",
                q: 0.66,
                ctr: 0.017,
              },
              {
                name: "Static | Studio bottle hero",
                body: "Dew Serum. 5% niacinamide, ceramides, nothing you can't pronounce.",
                title: "Dew Serum",
                cta: "SHOP_NOW",
                format: "image",
                layout: "center",
                label: "Studio bottle",
                q: 1.32,
                ctr: 0.008,
              },
              {
                name: "Static | 41,000 reviews",
                body: "41,000 five-star reviews can't all be wrong. ⭐⭐⭐⭐⭐ Try the serum risk-free for 60 days.",
                title: "41,000 reviews",
                cta: "SHOP_NOW",
                format: "image",
                layout: "type",
                label: "41k reviews",
                q: 0.8,
                ctr: 0.013,
              },
            ],
          },
        ],
      },
      {
        name: "Prospecting | Interests",
        objective: "OUTCOME_SALES",
        start: "01-10",
        end: "09-30",
        daily: 120,
        status: "PAUSED",
        adSets: [
          {
            name: "Interest: Yoga + Wellness",
            audience: "Interests: yoga, meditation, wellness",
            cpr: 1.9,
            cpm: 1.1,
            skew: { old: 1.2, an: 1.8 },
            ads: [
              {
                name: "Yoga | Calm skin, calm mind",
                body: "Calm skin, calm mind. Add Dew Serum to your evening ritual. 🧘",
                title: "Calm skin, calm mind",
                cta: "SHOP_NOW",
                format: "image",
                layout: "center",
                label: "Calm skin, calm mind",
                q: 1.25,
                ctr: 0.007,
              },
              {
                name: "Yoga | Brand film 30s",
                body: "Skincare, reimagined. Discover the Dewdrop philosophy.",
                title: "The Dewdrop philosophy",
                cta: "LEARN_MORE",
                format: "video",
                layout: "type",
                label: "Brand film",
                q: 1.7,
                ctr: 0.005,
              },
            ],
          },
          {
            name: "Lookalike 1% | Purchasers 180d",
            audience: "Lookalike 1% of purchasers (180 days)",
            cpr: 0.95,
            cpm: 1.2,
            skew: { female: 1.3, reels: 1.1 },
            ads: [
              {
                name: "LAL | Before/after texture",
                body: "Texture check: week 1 vs week 6. Same lighting, same phone, same girl. 💧",
                title: "Week 1 vs week 6",
                cta: "SHOP_NOW",
                format: "carousel",
                layout: "split",
                label: "Week 1 vs week 6",
                q: 0.78,
                ctr: 0.015,
              },
              {
                name: "LAL | 3 mistakes with niacinamide",
                body: "3 mistakes people make with niacinamide (the 2nd one is why it stings). Our serum fixes all three.",
                title: "3 niacinamide mistakes",
                cta: "SHOP_NOW",
                format: "reel",
                layout: "ugc",
                label: "3 mistakes",
                q: 0.72,
                ctr: 0.018,
              },
            ],
          },
        ],
      },
      {
        name: "Retargeting | Cart + viewers 30d",
        objective: "OUTCOME_SALES",
        start: "02-01",
        end: "12-31",
        daily: 70,
        status: "ACTIVE",
        adSets: [
          {
            name: "Viewed or added to cart 30d",
            audience: "Website visitors + add-to-cart, last 30 days",
            cpr: 0.55,
            cpm: 1.6,
            skew: { female: 1.3 },
            ads: [
              {
                name: "RT | Still thinking about it?",
                body: "Still thinking about it? Your Dew Serum is waiting, and shipping is on us this week.",
                title: "Free shipping this week",
                cta: "SHOP_NOW",
                format: "image",
                layout: "split",
                label: "Still thinking?",
                q: 0.7,
                ctr: 0.021,
              },
              {
                name: "RT | Dynamic catalog",
                body: "Picked for you from the Dewdrop range.",
                title: "Picked for you",
                cta: "SHOP_NOW",
                format: "carousel",
                layout: "center",
                label: "Catalog",
                q: 1.05,
                ctr: 0.012,
              },
            ],
          },
        ],
      },
      {
        name: "BFCM | 30% off sitewide",
        objective: "OUTCOME_SALES",
        start: "11-14",
        end: "12-02",
        daily: 950,
        status: "ARCHIVED",
        adSets: [
          {
            name: "BFCM | Broad US",
            audience: "Advantage+ audience, US (broad)",
            cpr: 0.7,
            cpm: 1.65,
            skew: { female: 1.3, reels: 1.2 },
            ads: [
              {
                name: "BFCM | The only sale we do all year",
                body: "The only sale we do all year. 30% off everything, ends Monday at midnight. ⏰",
                title: "30% off, once a year",
                cta: "SHOP_NOW",
                format: "reel",
                layout: "type",
                label: "Once-a-year sale",
                q: 0.62,
                ctr: 0.024,
              },
              {
                name: "BFCM | Gift set unboxing",
                body: "Unboxing the Glow Set: serum, cream, and a scrunchie we didn't need to include but did.",
                title: "Glow Set unboxing",
                cta: "SHOP_NOW",
                format: "reel",
                layout: "ugc",
                label: "Gift set unboxing",
                q: 0.75,
                ctr: 0.02,
              },
              {
                name: "BFCM | Banner 30% OFF",
                body: "BLACK FRIDAY SALE 30% OFF SITEWIDE. SHOP NOW.",
                title: "30% OFF",
                cta: "SHOP_NOW",
                format: "image",
                layout: "type",
                label: "30% OFF banner",
                q: 1.45,
                ctr: 0.009,
              },
            ],
          },
        ],
      },
      {
        name: "Test | Audience Network placements",
        objective: "OUTCOME_SALES",
        start: "05-01",
        end: "07-15",
        daily: 60,
        status: "ARCHIVED",
        adSets: [
          {
            name: "AN only | Rewarded video",
            audience: "Audience Network only, US",
            cpr: 3.2,
            cpm: 0.35,
            skew: { an: 6, young: 1.5 },
            ads: [
              {
                name: "AN | Brand film 15s",
                body: "Skincare, reimagined.",
                title: "Dewdrop",
                cta: "SHOP_NOW",
                format: "video",
                layout: "type",
                label: "15s brand film",
                q: 1.2,
                ctr: 0.003,
              },
            ],
          },
        ],
      },
    ],
    organic: {
      fbPerWeek: 3,
      igPerWeek: 6,
      hours: [11, 18, 19, 20],
      days: [1, 3, 4, 0],
      fbFollowers: [18400, 19900],
      igFollowers: [61200, 88400],
      fbReach: 2100,
      igReach: 6500,
      topics: [
        {
          topic: "Routines & how-tos",
          weight: 3,
          perf: 1.45,
          captions: [
            "The 3-step night routine our founder actually uses.",
            "How much serum is too much? (It's less than you think.)",
            "Layering order, explained in 20 seconds.",
          ],
        },
        {
          topic: "Customer results",
          weight: 2,
          perf: 1.6,
          captions: [
            "Maya's week 8 update made our whole team cry.",
            "Real skin, real texture, real progress. Shared with permission.",
            "Your reviews this month, read out loud.",
          ],
        },
        {
          topic: "Product shots",
          weight: 3,
          perf: 0.7,
          captions: [
            "Dew Serum, in its natural habitat.",
            "New bottle, same formula.",
            "The Glow Set is back in stock.",
          ],
        },
        {
          topic: "Ingredient science",
          weight: 2,
          perf: 1.15,
          captions: [
            "Niacinamide vs vitamin C: can you use both?",
            "Why we left fragrance out.",
            "What a ceramide actually does, with a diagram.",
          ],
        },
        {
          topic: "Memes & trends",
          weight: 1,
          perf: 1.9,
          captions: [
            "Me explaining my 9-step routine to my boyfriend.",
            "Skincare girlies when the sun comes out.",
            "Tell me you have dry skin without telling me.",
          ],
        },
      ],
    },
  },
  {
    id: "ironclad",
    seed: 3303,
    name: "Ironclad Studio",
    handle: "@ironclad.mcr",
    category: "Fitness studio",
    city: "Manchester",
    currency: "GBP",
    resultKind: "lead",
    resultLabel: "trial sign-ups",
    accent: "#16A34A",
    emoji: "🏋️",
    palette: [
      ["#EAF7EE", "#16A34A", "#0B2414"],
      ["#F1F5F9", "#0F172A", "#16A34A"],
      ["#FEF3C7", "#D97706", "#1C1206"],
      ["#E0F2FE", "#0284C7", "#06202E"],
    ],
    motifs: ["dumbbell", "flame", "star", "leaf"],
    baseCpr: 11,
    baseCpm: 8.5,
    aov: 0,
    season: [1.9, 1.3, 1.0, 0.95, 1.05, 0.8, 0.65, 0.7, 1.25, 1.0, 0.85, 0.7],
    efficiency: [0.75, 0.9, 1.0, 1.0, 0.95, 1.1, 1.25, 1.2, 0.85, 1.0, 1.1, 1.3],
    campaigns: [
      {
        name: "Leads | Free trial week – always on",
        objective: "OUTCOME_LEADS",
        start: "01-01",
        end: "12-31",
        daily: 38,
        status: "ACTIVE",
        adSets: [
          {
            name: "5 miles | 22-45 | Instant form",
            audience: "Within 5 miles, 22–45, instant form",
            cpr: 0.85,
            cpm: 1,
            skew: { young: 1.15, female: 1.05, reels: 1.2 },
            ads: [
              {
                name: "Trial | Your first week is on us",
                body: "Your first week is on us. 7 days, any class, no contract, no awkward sales chat. Claim your spot 👇",
                title: "Free trial week",
                cta: "SIGN_UP",
                format: "image",
                layout: "split",
                label: "First week on us",
                q: 0.6,
                ctr: 0.02,
              },
              {
                name: "Trial | Coach Dan's 20-sec class tour",
                body: "Never been to a gym class? Coach Dan shows you exactly what happens in your first session. Nothing scary, promise.",
                title: "What your first class looks like",
                cta: "SIGN_UP",
                format: "reel",
                layout: "ugc",
                label: "20-sec class tour",
                q: 0.55,
                ctr: 0.023,
              },
              {
                name: "Trial | Transformation photo",
                body: "Lose 10kg in 6 weeks with Ironclad! 💪 Results guaranteed.",
                title: "Lose 10kg in 6 weeks",
                cta: "SIGN_UP",
                format: "image",
                layout: "split",
                label: "Transformation photo",
                q: 1.9,
                ctr: 0.008,
                stopAfter: 45,
              },
            ],
          },
          {
            name: "Interests: Running + CrossFit",
            audience: "Interests: running, CrossFit, marathons",
            cpr: 1.35,
            cpm: 1.15,
            skew: { old: 1.1 },
            ads: [
              {
                name: "Runners | Strength for runners",
                body: "Runners: 2 strength sessions a week = fewer injuries and a faster 10k. Try a week free.",
                title: "Strength for runners",
                cta: "SIGN_UP",
                format: "carousel",
                layout: "center",
                label: "Strength for runners",
                q: 0.8,
                ctr: 0.014,
              },
              {
                name: "Runners | Gym equipment showcase",
                body: "State-of-the-art equipment. Premium facilities. Ironclad Studio.",
                title: "Premium facilities",
                cta: "LEARN_MORE",
                format: "video",
                layout: "type",
                label: "Equipment showcase",
                q: 2.2,
                ctr: 0.005,
              },
            ],
          },
        ],
      },
      {
        name: "New Year | January challenge",
        objective: "OUTCOME_LEADS",
        start: "12-27",
        end: "02-05",
        daily: 95,
        status: "ARCHIVED",
        adSets: [
          {
            name: "NY | 10 miles | 20-55",
            audience: "Within 10 miles, 20–55",
            cpr: 0.75,
            cpm: 1.3,
            skew: { female: 1.15, reels: 1.15 },
            ads: [
              {
                name: "NY | 28 days, 28 people",
                body: "28 days. 28 spots. One group that won't let you quit in week 2. The January Challenge starts on the 6th.",
                title: "28 days, 28 spots",
                cta: "SIGN_UP",
                format: "reel",
                layout: "ugc",
                label: "28 days, 28 spots",
                q: 0.52,
                ctr: 0.027,
              },
              {
                name: "NY | New year new you",
                body: "New year, new you! Join Ironclad Studio today.",
                title: "New year, new you",
                cta: "SIGN_UP",
                format: "image",
                layout: "type",
                label: "New year, new you",
                q: 1.55,
                ctr: 0.009,
              },
            ],
          },
        ],
      },
      {
        name: "September | Back-to-routine",
        objective: "OUTCOME_LEADS",
        start: "08-28",
        end: "10-05",
        daily: 55,
        status: "ARCHIVED",
        adSets: [
          {
            name: "Sept | Parents 30-50",
            audience: "Within 5 miles, 30–50, parents",
            cpr: 0.8,
            cpm: 1.1,
            skew: { old: 1.3, female: 1.2 },
            ads: [
              {
                name: "Sept | 6:15am class, done by school run",
                body: "Kids back at school? Our 6:15am class has you done, showered and back before the school run.",
                title: "Done before the school run",
                cta: "SIGN_UP",
                format: "image",
                layout: "split",
                label: "Done by school run",
                q: 0.62,
                ctr: 0.021,
              },
              {
                name: "Sept | Class timetable",
                body: "Check out our full autumn class timetable. Something for everyone!",
                title: "Autumn timetable",
                cta: "LEARN_MORE",
                format: "image",
                layout: "type",
                label: "Class timetable",
                q: 1.7,
                ctr: 0.007,
              },
            ],
          },
        ],
      },
      {
        name: "Boost | Summer shred promo",
        objective: "OUTCOME_AWARENESS",
        start: "06-01",
        end: "07-31",
        daily: 22,
        status: "ARCHIVED",
        adSets: [
          {
            name: "Boost | Manchester 25mi",
            audience: "Manchester + 25 miles, 18–65+",
            cpr: 2.6,
            cpm: 0.7,
            skew: { an: 2.5, old: 1.3 },
            ads: [
              {
                name: "Boosted post | Summer shred",
                body: "SUMMER SHRED IS HERE ☀️💪 Get beach ready with Ironclad!",
                title: "Summer shred",
                cta: "LEARN_MORE",
                format: "image",
                layout: "type",
                label: "Summer shred",
                q: 1.5,
                ctr: 0.004,
              },
            ],
          },
        ],
      },
    ],
    organic: {
      fbPerWeek: 3.5,
      igPerWeek: 5,
      hours: [6, 7, 12, 19],
      days: [1, 3, 5],
      fbFollowers: [5200, 6100],
      igFollowers: [14300, 17900],
      fbReach: 1500,
      igReach: 2600,
      topics: [
        {
          topic: "Member wins",
          weight: 3,
          perf: 1.6,
          captions: [
            "Sarah deadlifted her bodyweight today. 14 months ago she'd never touched a barbell.",
            "Member of the month: Raj, 61, and the strongest grip in the building.",
            "First pull-up club welcomes 3 new members this week!",
          ],
        },
        {
          topic: "Workout tips",
          weight: 3,
          perf: 1.2,
          captions: [
            "3 mobility drills for desk workers. Save this for tomorrow.",
            "Stop doing this on your squats (coach Dan explains).",
            "Your 10-minute hotel room workout.",
          ],
        },
        {
          topic: "Class timetable",
          weight: 2,
          perf: 0.4,
          captions: [
            "This week's timetable is up.",
            "Bank holiday class changes.",
            "New 7pm HIIT class from Monday.",
          ],
        },
        {
          topic: "Coach content",
          weight: 2,
          perf: 1.05,
          captions: [
            "Meet coach Priya: ex-rower, current carb enthusiast.",
            "What our coaches eat before a 6am class.",
            "Coach Dan tries the 1,000-rep challenge. It did not go well.",
          ],
        },
        {
          topic: "Promos",
          weight: 1,
          perf: 0.55,
          captions: [
            "Bring a friend for free all week!",
            "20% off annual memberships until Sunday.",
            "Last 5 spots for the January Challenge.",
          ],
        },
      ],
      quietMonths: [8],
    },
  },
];
