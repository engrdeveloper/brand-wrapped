import { expect, test } from "vitest";
import { DEMO_IDS, generateDemo } from "../shared/demo";
import { classifyHook, computeDigest } from "../shared/digest";
import { computePlan, mockRecap } from "../shared/recap";
import { cardSvg, makeSnapshot } from "../shared/share";

test("demo data is deterministic", () => {
  const a = computeDigest(generateDemo("lumiere")!);
  const b = computeDigest(JSON.parse(JSON.stringify(generateDemo("lumiere")!)));
  expect(a.ads.spend).toBeCloseTo(b.ads.spend, 6);
  expect(a.ads.topAds.map((x) => x.id)).toEqual(b.ads.topAds.map((x) => x.id));
});

test("every demo brand has a full year of ads and organic posts", () => {
  expect(DEMO_IDS).toEqual(["lumiere", "dewdrop", "ironclad"]);
  for (const id of DEMO_IDS) {
    const data = generateDemo(id)!;
    const d = computeDigest(data);
    expect(d.ads.spend).toBeGreaterThan(1000);
    expect(d.ads.monthly.filter((m) => m.spend > 0)).toHaveLength(12);
    expect(d.ads.topAds.length).toBeGreaterThanOrEqual(4);
    expect(d.ads.wasters).toHaveLength(5);
    expect(d.organic.facebook.posts).toBeGreaterThan(50);
    expect(d.organic.instagram.posts).toBeGreaterThan(100);
    expect(data.adDays.every((r) => r.date.startsWith("2026-"))).toBe(true);
  }
});

test("top ads beat the account average and wasters do not", () => {
  for (const id of DEMO_IDS) {
    const d = computeDigest(generateDemo(id)!);
    for (const a of d.ads.topAds) expect(a.cpr!).toBeLessThanOrEqual(d.ads.cpr!);
    for (const w of d.ads.wasters) expect(w.cpr === null || w.cpr > d.ads.cpr!).toBe(true);
    const topIds = new Set(d.ads.topAds.map((a) => a.id));
    expect(d.ads.wasters.some((w) => topIds.has(w.id))).toBe(false);
  }
});

test("monthly totals add up to the year", () => {
  const d = computeDigest(generateDemo("dewdrop")!);
  const sum = d.ads.monthly.reduce((a, m) => a + m.spend, 0);
  expect(sum).toBeCloseTo(d.ads.spend, 2);
  expect(d.ads.roas).toBeGreaterThan(1);
});

test("audience Network is the worst placement in demo data", () => {
  const d = computeDigest(generateDemo("ironclad")!);
  const worst = [...d.ads.placements].sort((a, b) => (b.cpr ?? 0) - (a.cpr ?? 0))[0];
  expect(worst?.label).toBe("Audience Network");
});

test("hook classifier", () => {
  expect(classifyHook("POV: you finally got the window table.").type).toBe("pov");
  expect(classifyHook("Only 14 tables for Valentine's evening.").type).toBe("scarcity");
  expect(classifyHook("Still thinking about it? Free shipping.").type).toBe("question");
  expect(classifyHook("41,000 five-star reviews can't all be wrong.").type).toBe("social_proof");
  expect(classifyHook("Welcome to our café.").type).toBe("statement");
});

test("plan budget splits sum to the 2027 total and words use real numbers", () => {
  for (const id of DEMO_IDS) {
    const d = computeDigest(generateDemo(id)!);
    const plan = computePlan(d);
    const total = plan.monthly.reduce((a, b) => a + b, 0);
    expect(Math.abs(total - plan.total2027)).toBeLessThanOrEqual(12);
    expect(plan.scale.length).toBeGreaterThan(0);
    expect(plan.stop.length).toBeGreaterThan(0);
    const recap = mockRecap(d);
    expect(recap.mode).toBe("mock");
    expect(recap.toast).toHaveLength(3);
    expect(recap.roast).toHaveLength(3);
    expect(recap.toast[0]).toContain(d.ads.topAds[0]!.results.toLocaleString("en-US"));
  }
});

test("share snapshot hides spend unless asked and the card is valid svg", () => {
  const d = computeDigest(generateDemo("lumiere")!);
  const r = mockRecap(d);
  expect(makeSnapshot(d, r, { showSpend: false }).stats.spend).toBeNull();
  const snap = makeSnapshot(d, r, { showSpend: true });
  expect(snap.stats.spend).toBeCloseTo(d.ads.spend);
  const svg = cardSvg(snap, "og");
  expect(svg.startsWith("<svg")).toBe(true);
  expect(svg).toContain("Café Lumière");
  expect(svg).toContain("demo data");
});
