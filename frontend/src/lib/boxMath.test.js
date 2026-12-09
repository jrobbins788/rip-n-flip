import {
  FEATURED_BOXES,
  boxPath,
  computeLedger,
  formatObserved,
  midpointOfValueRange,
  sealedSourceText,
} from "./boxMath";

describe("box ledger", () => {
  test("the index is the five flagship boxes", () => {
    expect(FEATURED_BOXES).toHaveLength(5);
    expect(FEATURED_BOXES.map((box) => box.sport)).toEqual(["NBA", "NFL", "MLB", "NHL", "Soccer"]);
  });

  test("a catalog pass is MID because a missing sealed price stays neutral", () => {
    const ledger = computeLedger(FEATURED_BOXES[0], null);
    expect(ledger.rating).toBe("MID");
    expect(ledger.verdictLine.startsWith("MID — Market Only: market score 1.00.")).toBe(true);
    expect(ledger.inputs.every((input) => input.source && Object.prototype.hasOwnProperty.call(input, "date"))).toBe(true);
    expect(ledger.math.filter((row) => row.setsVerdict).map((row) => row.result)).toEqual(["MID"]);
    expect(midpointOfValueRange("$200-2000+")).toBe(1100);
    expect(midpointOfValueRange("$30,000+")).toBe(30000);
  });

  test("a sealed comp above MSRP is a DUB and keeps the observation time", () => {
    const box = {
      ...FEATURED_BOXES[0],
      retailPrice: 800,
      tierOdds: [{ tier: "Auto", odds_text: "1:20", ratio: 0.05 }],
      chaseCards: [{ name: "One Chase", rarity: "Auto", value: "$100", why: "" }],
    };
    const observed = "2026-06-05T15:00:00Z";
    const ledger = computeLedger(box, {
      pack_cost: 1200,
      pack_cost_source: "sold",
      pack_cost_data_source: "ebay_active_proxy",
      pack_cost_observed_at: observed,
      chase: [{
        name: "One Chase",
        value_used: 100,
        source_label: "eBay Browse API active listings, used in place of sold prices",
        observed_at: observed,
      }],
      total_pulls: 0,
      actual_hit_rate: null,
      pulls_observed_at: null,
    });
    expect(ledger.rating).toBe("DUB");
    expect(ledger.verdictLine).toContain("market score 1.50");
    const sealed = ledger.inputs.find((input) => input.name === "Sealed market average");
    expect(sealed.date).toBe(observed);
    expect(sealed.source).toBe(sealedSourceText("sold", "ebay_active_proxy"));
    expect(formatObserved(observed)).toContain("ET");
    expect(formatObserved(null)).toBe("No date on file");
  });

  test("community pulls blend into the score and can land on TRASH", () => {
    const box = {
      slug: "blend",
      name: "Blend",
      sport: "NBA",
      tagline: "",
      whyHot: "",
      retailPrice: 800,
      badge: "",
      tierOdds: [{ tier: "Auto", odds_text: "1:20", ratio: 0.05 }],
      chaseCards: [{ name: "One", rarity: "Auto", value: "$10", why: "" }],
    };
    const ledger = computeLedger(box, {
      pack_cost: 400,
      pack_cost_source: "active",
      pack_cost_data_source: null,
      pack_cost_observed_at: "2026-12-01T18:00:00Z",
      chase: [],
      total_pulls: 100,
      actual_hit_rate: 0.02,
      pulls_observed_at: "2026-12-01T18:30:00Z",
    });
    expect(ledger.rating).toBe("TRASH");
    expect(ledger.verdictLine).toContain("score 0.48");
    expect(ledger.inputs.find((input) => input.name === "Actual hit rate").date).toBe("2026-12-01T18:30:00Z");
  });

  test("each featured box has a page path and a complete catalog ledger", () => {
    FEATURED_BOXES.forEach((box) => {
      expect(boxPath(box.slug)).toBe(`/box/${box.slug}`);
      const ledger = computeLedger(box, null);
      expect(["DUB", "MID", "TRASH"]).toContain(ledger.rating);
      expect(ledger.verdictLine.startsWith(`${ledger.rating} —`)).toBe(true);
      expect(ledger.inputs.length).toBeGreaterThan(8);
      ledger.inputs.forEach((input) => {
        expect(input.source.length).toBeGreaterThan(3);
        expect(Object.prototype.hasOwnProperty.call(input, "date")).toBe(true);
      });
      expect(ledger.math.some((row) => row.setsVerdict && row.result === ledger.rating)).toBe(true);
    });
  });
});
