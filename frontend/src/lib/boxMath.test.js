import {
  FEATURED_BOXES,
  boxPath,
  catalogValueSource,
  computeLedger,
  formatObserved,
  midpointOfValueRange,
  sealedSourceText,
} from "./boxMath";

const TOP4 = {
  "prizm-bball-hobby": 4.56,
  "prizm-fball-hobby": 0.55,
  "topps-chrome-baseball": 1.55,
  "upperdeck-hockey-s1": 5.4,
  "topps-ucl-chrome": 1.09,
};

describe("box ledger", () => {
  test("the index is the five flagship boxes", () => {
    expect(FEATURED_BOXES).toHaveLength(5);
    expect(FEATURED_BOXES.map((box) => box.sport)).toEqual(["NBA", "NFL", "MLB", "NHL", "Soccer"]);
  });

  test("a catalog pass is not rated until a sealed comp exists", () => {
    const ledger = computeLedger(FEATURED_BOXES[0], null);
    expect(ledger.rating).toBe("No market data yet");
    expect(ledger.verdictLine.startsWith("No market data yet —")).toBe(true);
    expect(ledger.verdictLine).toContain("sealed market demand with MSRP");
    expect(ledger.inputs.every((input) => input.source && Object.prototype.hasOwnProperty.call(input, "date"))).toBe(true);
    expect(ledger.math.filter((row) => row.setsVerdict).map((row) => row.result)).toEqual(["No market data yet"]);
    expect(ledger.math.some((row) => row.step === "Rip margin")).toBe(false);
    expect(ledger.math.some((row) => row.step === "Expected pull value")).toBe(false);
    expect(ledger.inputs.some((input) => input.name === "Non-chase floor")).toBe(false);
    const chase = ledger.math.find((row) => row.step === "Top 4 chase EV");
    expect(chase.setsVerdict).toBe(false);
    expect(chase.result).toBe("$4.56");
    expect(midpointOfValueRange("$200-2000+")).toBe(200);
    expect(midpointOfValueRange("$30,000+")).toBe(30000);
    expect(midpointOfValueRange("$200-800")).toBe(500);
    expect(catalogValueSource("$200-2000+")).toBe("Catalog range, low end");
    const wemby = ledger.inputs.find((input) => input.name === "Chase value: Wembanyama Prizm RC");
    expect(wemby.value).toBe("$200.00");
    expect(wemby.source).toBe("Catalog range, low end");
    ledger.inputs.forEach((input) => {
      expect(input.source).not.toMatch(/ebay/i);
      expect(input.source).not.toContain("Floor of open-ended");
    });
  });

  test("each featured card uses its own checklist probability", () => {
    const hockey = computeLedger(FEATURED_BOXES.find((box) => box.slug === "upperdeck-hockey-s1"), null);
    const odds = hockey.math.find((row) => row.step === "Per-card chase probability");
    expect(odds.formula).toBe("tier ratio / checklist pool");
    expect(odds.substitution).toContain("Bedard Young Guns RC: 0.25 / 50 = 0.005");
    const basketball = computeLedger(FEATURED_BOXES[0], null);
    const gold = basketball.math.find((row) => row.step === "Top 4 chase EV");
    expect(gold.substitution).toContain("$30,000.00 × 0.00001667 = $0.50");
    expect(gold.substitution).not.toContain("× 0 =");
    expect(odds.substitution).toContain("Carlsson YG: 0.25 / 50 = 0.005");
    expect(odds.substitution).not.toContain("0.125");

    const football = FEATURED_BOXES.find((box) => box.slug === "prizm-fball-hobby");
    const mahomes = football.chaseCards.find((card) => card.name === "Mahomes Color Blast");
    expect(mahomes.tier).toBe("Color Blast");
    expect(football.tierOdds.find((tier) => tier.tier === "Color Blast").ratio).toBe(0.005);

    const soccer = FEATURED_BOXES.find((box) => box.slug === "topps-ucl-chrome");
    const superfractor = soccer.chaseCards.find((card) => card.name === "SuperFractor 1/1");
    expect(superfractor.tier).toBe("SuperFractor 1/1");
    expect(soccer.tierOdds.find((tier) => tier.tier === "SuperFractor 1/1").ratio).toBe(0.001);

    FEATURED_BOXES.forEach((box) => {
      box.chaseCards.forEach((card) => {
        expect(card.checklistPoolSize).toBeGreaterThan(1);
        expect(box.tierOdds.some((tier) => tier.tier === card.tier)).toBe(true);
      });
      const ledger = computeLedger(box, null);
      expect(ledger.top4ChaseEv).toBeCloseTo(TOP4[box.slug], 2);
    });
  });

  test("a sealed comp above MSRP is a DUB and keeps the observation time", () => {
    const box = {
      ...FEATURED_BOXES[0],
      retailPrice: 800,
      tierOdds: [{ tier: "Auto", odds_text: "1:20", ratio: 0.05 }],
      chaseCards: [{ name: "One Chase", rarity: "Auto", value: "$100", why: "", tier: "Auto", checklistPoolSize: 20 }],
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
        data_source: "ebay_active_proxy",
        observed_at: observed,
      }],
      total_pulls: 0,
      actual_hit_rate: null,
      pulls_observed_at: null,
    });
    expect(ledger.rating).toBe("DUB");
    expect(ledger.verdictLine).toContain("market score 1.50");
    expect(ledger.verdictLine).toContain("Sealed market demand vs MSRP");
    expect(ledger.verdictLine).not.toMatch(/paying out/i);
    expect(ledger.verdictLine).toContain("not a reason to rip a box bought at the resale price");
    const sealed = ledger.inputs.find((input) => input.name === "Sealed market average");
    expect(sealed.date).toBe(observed);
    expect(sealed.source).toBe(sealedSourceText("sold", "ebay_active_proxy"));
    expect(sealed.source).not.toMatch(/ebay/i);
    const chase = ledger.inputs.find((input) => input.name === "Chase value: One Chase");
    expect(chase.source).toBe("Current listings");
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
      chaseCards: [{ name: "One", rarity: "Auto", value: "$10", why: "", tier: "Auto", checklistPoolSize: 20 }],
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
    expect(ledger.verdictLine).toContain("Sealed market demand vs MSRP");
    expect(ledger.inputs.find((input) => input.name === "Actual hit rate").date).toBe("2026-12-01T18:30:00Z");
  });

  test("each featured box has a page path and a complete catalog ledger", () => {
    FEATURED_BOXES.forEach((box) => {
      expect(boxPath(box.slug)).toBe(`/box/${box.slug}`);
      const ledger = computeLedger(box, null);
      expect(ledger.rating).toBe("No market data yet");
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
