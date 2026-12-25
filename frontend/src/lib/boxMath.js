/**
 * Score math for the five featured boxes.
 *
 * This is the same rule as `_intelligence_adjust` in backend/server.py:
 *   market_perf = sealed average / MSRP, or 1.00 when the pack cost is the MSRP fallback
 *   internal_perf = actual hit rate / expected hit rate
 *   final_score = market_perf × market weight + internal_perf × pull weight
 *   DUB ≥ 1.05, MID ≥ 0.70, otherwise TRASH
 *
 * With no sealed comp the word is "No market data yet".
 * Top 4 chase EV is the four listed cards only. It does not pick the word.
 * Source sentences for a sealed price match backend/box_math.py.
 */

export const FEATURED_BOXES = [
  {
    slug: "prizm-bball-hobby",
    name: "Panini Prizm Basketball Hobby",
    sport: "NBA",
    tagline: "Wemby RC chase",
    whyHot: "Generational rookie class + color prizms exploding",
    retailPrice: 800,
    badge: "🔥 WEMBY SZN",
    tierOdds: [
      { tier: "Base / Veterans", odds_text: "Every pack", ratio: 1.0 },
      { tier: "Color Prizms", odds_text: "1:6 packs", ratio: 0.16 },
      { tier: "Silver/Gold parallels", odds_text: "1:24 packs", ratio: 0.04 },
      { tier: "Auto", odds_text: "1:48 packs", ratio: 0.021 },
      { tier: "Numbered /10 or less", odds_text: "1:case", ratio: 0.005 },
    ],
    chaseCards: [
      { name: "Wembanyama Prizm RC", rarity: "Base RC (chase parallel)", value: "$200-2000+", why: "Generational", tier: "Color Prizms", checklistPoolSize: 300 },
      { name: "Wembanyama Gold Prizm /10", rarity: "Gold /10", value: "$30,000+", why: "Top tier grail", tier: "Numbered /10 or less", checklistPoolSize: 300 },
      { name: "Wembanyama Auto /99", rarity: "Numbered Auto", value: "$15,000+", why: "1-of-99 Wemby on-card", tier: "Auto", checklistPoolSize: 100 },
      { name: "Edwards Choice Prizm", rarity: "Insert", value: "$200-800", why: "Face of new gen", tier: "Silver/Gold parallels", checklistPoolSize: 25 },
    ],
  },
  {
    slug: "prizm-fball-hobby",
    name: "Panini Prizm Football Hobby",
    sport: "NFL",
    tagline: "Gold standard",
    whyHot: "CJ Stroud / Caleb Williams RC demand through the roof",
    retailPrice: 500,
    badge: "🔥 HOT",
    tierOdds: [
      { tier: "Base / Rookies", odds_text: "Every pack", ratio: 1.0 },
      { tier: "Color Prizms", odds_text: "1:6 packs", ratio: 0.16 },
      { tier: "Silver Prizm RC", odds_text: "1:8 packs", ratio: 0.125 },
      { tier: "Auto", odds_text: "1:24 packs", ratio: 0.041 },
      { tier: "Numbered /25 or less", odds_text: "1:case", ratio: 0.005 },
      { tier: "Color Blast", odds_text: "1:case", ratio: 0.005 },
    ],
    chaseCards: [
      { name: "CJ Stroud Prizm RC", rarity: "Base RC", value: "$50-500", why: "OROY", tier: "Color Prizms", checklistPoolSize: 300 },
      { name: "Caleb Williams Prizm RC", rarity: "Base RC", value: "$30-300", why: "Bears QB future", tier: "Color Prizms", checklistPoolSize: 300 },
      { name: "Mahomes Color Blast", rarity: "Insert", value: "$300-1500", why: "GOAT chase insert", tier: "Color Blast", checklistPoolSize: 20 },
      { name: "Stroud Gold /10", rarity: "Gold /10", value: "$3000-8000", why: "Top RC parallel", tier: "Numbered /25 or less", checklistPoolSize: 300 },
    ],
  },
  {
    slug: "topps-chrome-baseball",
    name: "Topps Chrome Baseball Hobby",
    sport: "MLB",
    tagline: "Refractor heaven",
    whyHot: "Ohtani era + prospect Bowman crossovers",
    retailPrice: 400,
    badge: "📈 RISING",
    tierOdds: [
      { tier: "Base", odds_text: "Every pack", ratio: 1.0 },
      { tier: "Refractor", odds_text: "1:4 packs", ratio: 0.25 },
      { tier: "Color Refractor", odds_text: "1:12 packs", ratio: 0.083 },
      { tier: "Auto", odds_text: "2:hobby box", ratio: 0.083 },
      { tier: "SuperFractor 1/1", odds_text: "1:case+", ratio: 0.001 },
    ],
    chaseCards: [
      { name: "Ohtani Refractor", rarity: "Refractor", value: "$100-600", why: "Two-way legend", tier: "Refractor", checklistPoolSize: 200 },
      { name: "Holliday Refractor RC", rarity: "Rookie Refractor", value: "$150-500", why: "#1 prospect", tier: "Refractor", checklistPoolSize: 200 },
      { name: "Ohtani SuperFractor 1/1", rarity: "1/1", value: "$50,000+", why: "Ultimate grail", tier: "SuperFractor 1/1", checklistPoolSize: 200 },
      { name: "Gold Refractor /50", rarity: "Gold /50", value: "$200-2000", why: "Centered chase", tier: "Color Refractor", checklistPoolSize: 200 },
    ],
  },
  {
    slug: "upperdeck-hockey-s1",
    name: "Upper Deck Series 1 Hockey",
    sport: "NHL",
    tagline: "Young Guns country",
    whyHot: "Bedard Young Guns still carrying the product",
    retailPrice: 100,
    badge: "❄️ STAPLE",
    tierOdds: [
      { tier: "Base", odds_text: "Every pack", ratio: 1.0 },
      { tier: "Canvas", odds_text: "1:6 packs", ratio: 0.16 },
      { tier: "Young Guns", odds_text: "1:4 packs", ratio: 0.25 },
      { tier: "Exclusives /100", odds_text: "1:hobby box", ratio: 0.041 },
      { tier: "High Gloss /10", odds_text: "1:case", ratio: 0.005 },
    ],
    chaseCards: [
      { name: "Bedard Young Guns RC", rarity: "YG Rookie", value: "$100-800", why: "Generational", tier: "Young Guns", checklistPoolSize: 50 },
      { name: "Carlsson YG", rarity: "YG Rookie", value: "$30-150", why: "Strong sophomore", tier: "Young Guns", checklistPoolSize: 50 },
      { name: "McDavid Canvas", rarity: "Canvas Parallel", value: "$15-60", why: "Best player on planet", tier: "Canvas", checklistPoolSize: 200 },
      { name: "Bedard Exclusives /100", rarity: "Numbered /100", value: "$1500-5000", why: "Chase parallel", tier: "Exclusives /100", checklistPoolSize: 50 },
    ],
  },
  {
    slug: "topps-ucl-chrome",
    name: "Topps Chrome UCL Soccer",
    sport: "Soccer",
    tagline: "Euro chrome",
    whyHot: "Bellingham + Mbappe Madrid mega chase",
    retailPrice: 250,
    badge: "⚽ GLOBAL",
    tierOdds: [
      { tier: "Base", odds_text: "Every pack", ratio: 1.0 },
      { tier: "Refractor", odds_text: "1:4 packs", ratio: 0.25 },
      { tier: "Color Refractor", odds_text: "1:18 packs", ratio: 0.055 },
      { tier: "Auto", odds_text: "1:hobby box", ratio: 0.041 },
      { tier: "Numbered /5 or less", odds_text: "1:case", ratio: 0.005 },
      { tier: "SuperFractor 1/1", odds_text: "1:case+", ratio: 0.001 },
    ],
    chaseCards: [
      { name: "Bellingham Refractor", rarity: "Refractor", value: "$50-300", why: "Madrid superstar", tier: "Refractor", checklistPoolSize: 200 },
      { name: "Mbappe Refractor RC variation", rarity: "Refractor", value: "$80-500", why: "Madrid debut RC", tier: "Refractor", checklistPoolSize: 200 },
      { name: "Yamal Refractor RC", rarity: "Rookie Refractor", value: "$100-600", why: "Generational young talent", tier: "Refractor", checklistPoolSize: 200 },
      { name: "SuperFractor 1/1", rarity: "1/1", value: "$15,000+", why: "Top of the food chain", tier: "SuperFractor 1/1", checklistPoolSize: 200 },
    ],
  },
];

const TIER1_MAX = 50;
const TIER2_MAX = 200;

export function isFeaturedBox(packId) {
  return FEATURED_BOXES.some((box) => box.slug === packId);
}

export function boxBySlug(slug) {
  return FEATURED_BOXES.find((box) => box.slug === slug) || null;
}

export function boxPath(packId) {
  return isFeaturedBox(packId) ? `/box/${packId}` : `/analyzer?pack=${packId}`;
}

function rangeNumbers(raw) {
  if (!raw) return [];
  return String(raw).replace(/\$/g, "").replace(/,/g, "").match(/\d+/g) || [];
}

export function midpointOfValueRange(raw) {
  const nums = rangeNumbers(raw);
  if (nums.length === 0) return 0;
  const first = Number(nums[0]);
  if (String(raw || "").includes("+") || nums.length === 1) return first;
  return (first + Number(nums[1])) / 2;
}

export function catalogValueSource(raw) {
  return String(raw || "").includes("+") ? "Catalog range, low end" : "Catalog range, middle";
}

export function sealedSourceText(source, dataSource) {
  if (source === "msrp_fallback") {
    return "No sealed comp. Market performance is held at 1.00× so a missing price does not force a TRASH rating.";
  }
  if (dataSource === "ebay_active_proxy") {
    return "Current listings, used in place of sold prices";
  }
  const labels = {
    sold: "Recent sold comps",
    active: "Current listings",
    cached_sold: "Saved comps, 7 days old or newer",
    cached_active: "Saved listings, 7 days old or newer",
    last_known: "Last saved sealed average, older than the 7-day cache",
  };
  return labels[source] || "Saved sealed average";
}

function publicSourceText(text, fallback) {
  const value = String(text || "");
  if (!value || /ebay/i.test(value) || /floor of open-ended/i.test(value) || /midpoint of the catalog/i.test(value)) {
    return fallback;
  }
  return value;
}

function chaseValueSource(card, overlay) {
  const catalog = catalogValueSource(card.value);
  if (!overlay || overlay.value_used == null || overlay.value_used === "") return catalog;
  const label = String(overlay.source_label || "");
  if (
    overlay.data_source === "estimated"
    || /catalog range/i.test(label)
    || /midpoint/i.test(label)
    || /floor of open-ended/i.test(label)
  ) {
    return catalog;
  }
  if (overlay.data_source === "ebay_active_proxy" || /active|listing/i.test(label)) {
    return "Current listings";
  }
  return "Recent sold comps";
}

function chaseProbability(box, card) {
  const tier = (box.tierOdds || []).find((item) => item.tier === card.tier);
  const pool = Number(card.checklistPoolSize);
  if (!tier || !Number.isFinite(pool) || pool < 1) {
    throw new Error(`${card.name} needs a tier and a checklist pool`);
  }
  return tier.ratio / pool;
}

export function formatObserved(iso) {
  if (!iso) return "No date on file";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "No date on file";
  const formatted = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York",
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
  return `${formatted} ET`;
}

export function formatMoney(amount) {
  const number = Number(amount);
  if (!Number.isFinite(number)) return "—";
  return number.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function round4(value) {
  return Math.round(value * 10000) / 10000;
}

function confidenceForPulls(total) {
  if (total < TIER1_MAX) {
    return { tier: 1, label: "Market Only", market: 1, pull: 0 };
  }
  if (total < TIER2_MAX) {
    return { tier: 2, label: "Market Verified", market: 0.8, pull: 0.2 };
  }
  return { tier: 3, label: "Community Hardened", market: 0.5, pull: 0.5 };
}

function trimNumber(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) return "—";
  if (number === 0) return "0";
  // Four decimals turns a 1-in-60,000 chase into 0. Keep eight so the row still multiplies.
  const rounded = Math.round(number * 1e8) / 1e8;
  return String(rounded);
}

function ratingFromScore(finalScore) {
  if (finalScore >= 1.05) {
    return {
      rating: "DUB",
      blurb: "Sealed market demand is above MSRP. That is a retail find. It is not a reason to rip a box bought at the resale price.",
    };
  }
  if (finalScore >= 0.7) {
    return {
      rating: "MID",
      blurb: "Sealed market demand is close to MSRP. The rating compares the sealed price with MSRP, not the cards inside.",
    };
  }
  return {
    rating: "TRASH",
    blurb: "Sealed market demand is below MSRP. The rating compares the sealed price with MSRP, not the cards inside.",
  };
}

/**
 * @param {object} box catalog box
 * @param {object | null} live optional overlay from GET /api/boxes/:slug
 */
export function computeLedger(box, live = null) {
  const msrp = Number(box.retailPrice);
  const packCostSource = live?.pack_cost_source || "msrp_fallback";
  const packCost = packCostSource === "msrp_fallback"
    ? msrp
    : Number(live?.pack_cost);
  const packCostDataSource = live?.pack_cost_data_source || null;
  const packCostObservedAt = packCostSource === "msrp_fallback"
    ? null
    : (live?.pack_cost_observed_at || null);
  const totalPulls = Number(live?.total_pulls || 0);
  const pullsObservedAt = live?.pulls_observed_at || null;
  const actualHitRate = totalPulls > 0
    ? Number(live?.actual_hit_rate || 0)
    : null;

  const chaseByName = new Map(
    (live?.chase || []).filter((card) => card && card.name).map((card) => [card.name, card]),
  );

  const inputs = [];
  const addInput = (name, value, source, date) => {
    inputs.push({ name, value, source, date: date || null });
  };

  addInput("MSRP", formatMoney(msrp), "Rip N' Flip product catalog", null);

  if (packCostSource === "msrp_fallback") {
    addInput(
      "Sealed market average",
      "Not observed",
      sealedSourceText("msrp_fallback", null),
      null,
    );
    addInput(
      "Pack cost used",
      formatMoney(msrp),
      "Catalog MSRP, because no sealed comp was available",
      null,
    );
  } else {
    const source = publicSourceText(
      live?.pack_cost_source_text,
      sealedSourceText(packCostSource, packCostDataSource),
    );
    addInput("Sealed market average", formatMoney(packCost), source, packCostObservedAt);
    addInput(
      "Pack cost used",
      formatMoney(packCost),
      `${source}. This is the sealed average the score divides by MSRP.`,
      packCostObservedAt,
    );
  }

  let rareRatio = 0;
  box.tierOdds.forEach((tier) => {
    addInput(
      `Tier odds: ${tier.tier}`,
      `${tier.odds_text} (ratio ${tier.ratio})`,
      "Odds recorded in the Rip N' Flip product catalog",
      null,
    );
    if (tier.ratio < 0.1) rareRatio += tier.ratio;
  });

  const declared = rareRatio || 0.05;
  const chaseTerms = box.chaseCards.map((card) => {
    const overlay = chaseByName.get(card.name);
    const hasLiveValue = overlay && overlay.value_used != null && overlay.value_used !== "";
    const value = hasLiveValue ? Number(overlay.value_used) : midpointOfValueRange(card.value);
    const probability = chaseProbability(box, card);
    const source = chaseValueSource(card, overlay);
    const date = hasLiveValue ? (overlay.observed_at || null) : null;
    addInput(`Chase value: ${card.name}`, formatMoney(value), source, date);
    return { name: card.name, value, probability, pool: card.checklistPoolSize, tier: card.tier, contribution: value * probability };
  });

  addInput(
    "Community pulls",
    String(totalPulls),
    "Logged pulls in the internal_hit_rates collection",
    totalPulls > 0 ? pullsObservedAt : null,
  );
  if (actualHitRate != null) {
    addInput(
      "Actual hit rate",
      trimNumber(actualHitRate),
      "Share of logged pulls tagged chase, auto, or super rare",
      pullsObservedAt,
    );
  }

  const top4ChaseEv = Math.round(chaseTerms.reduce((sum, term) => sum + term.contribution, 0) * 100) / 100;

  let marketPerf;
  let marketSubstitution;
  if (packCostSource === "msrp_fallback") {
    marketPerf = 1;
    marketSubstitution = "Pack cost is the MSRP fallback, so market_perf is set to 1.00 instead of dividing MSRP by itself.";
  } else {
    marketPerf = round4(packCost / msrp);
    marketSubstitution = `${formatMoney(packCost)} / ${formatMoney(msrp)} = ${marketPerf.toFixed(4)}`;
  }

  const internalPerf = actualHitRate == null ? null : round4(actualHitRate / declared);
  const confidence = confidenceForPulls(totalPulls);
  let usedMarket = 1;
  let usedPull = 0;
  let finalScore = marketPerf;
  if (internalPerf != null && confidence.pull > 0) {
    usedMarket = confidence.market;
    usedPull = confidence.pull;
    finalScore = round4(marketPerf * usedMarket + internalPerf * usedPull);
  }

  const noMarket = packCostSource === "msrp_fallback";
  const scored = ratingFromScore(finalScore);
  const rating = noMarket ? "No market data yet" : scored.rating;
  const blurb = noMarket
    ? "No sealed comp, so this box is not rated. A rating compares sealed market demand with MSRP."
    : scored.blurb;
  const summary = noMarket
    ? blurb
    : usedPull > 0
      ? `${confidence.label} (${totalPulls} community pulls + live market): score ${finalScore.toFixed(2)}. Sealed market demand vs MSRP. ${blurb}`
      : `${confidence.label}: market score ${marketPerf.toFixed(2)}. Sealed market demand vs MSRP. ${blurb}`;

  const probabilityList = chaseTerms
    .map((term) => {
      const tier = box.tierOdds.find((item) => item.tier === term.tier);
      return `${term.name}: ${tier.ratio} / ${term.pool} = ${trimNumber(term.probability)}`;
    })
    .join("; ");
  const contributionList = chaseTerms
    .map((term) => `${formatMoney(term.value)} × ${trimNumber(term.probability)} = ${formatMoney(term.contribution)}`)
    .join("; ");

  const math = [
    {
      step: "Rare-tier ratio",
      formula: "Sum of catalog tier ratios below 0.10",
      substitution: box.tierOdds
        .filter((tier) => tier.ratio < 0.1)
        .map((tier) => `${tier.tier} ${tier.ratio}`)
        .join(" + ") || "none, so the baseline falls back to 0.05",
      result: trimNumber(rareRatio || 0.05),
      setsVerdict: false,
    },
    {
      step: "Per-card chase probability",
      formula: "tier ratio / checklist pool",
      substitution: probabilityList,
      result: chaseTerms.map((term) => trimNumber(term.probability)).join(", "),
      setsVerdict: false,
    },
    {
      step: "Top 4 chase EV",
      formula: "Σ (card value × tier ratio / checklist pool), rounded to cents",
      substitution: contributionList,
      result: formatMoney(top4ChaseEv),
      setsVerdict: false,
    },
    {
      step: "Market performance",
      formula: "market_perf = sealed average / MSRP",
      substitution: marketSubstitution,
      result: `${marketPerf.toFixed(2)}×`,
      setsVerdict: false,
    },
    {
      step: "Hit-rate performance",
      formula: "internal_perf = actual hit rate / expected hit rate",
      substitution: internalPerf == null
        ? "No community pulls, so internal_perf is not applied."
        : `${trimNumber(actualHitRate)} / ${trimNumber(declared)} = ${internalPerf.toFixed(4)}`,
      result: internalPerf == null ? "—" : `${internalPerf.toFixed(2)}×`,
      setsVerdict: false,
    },
    {
      step: "Final score",
      formula: "final_score = market_perf × market weight + internal_perf × pull weight",
      substitution: internalPerf == null || usedPull === 0
        ? `${marketPerf.toFixed(4)} × 1.00 (pull weight is 0 at ${confidence.label})`
        : `${marketPerf.toFixed(4)} × ${usedMarket} + ${internalPerf.toFixed(4)} × ${usedPull}`,
      result: `${finalScore.toFixed(2)}×`,
      setsVerdict: false,
    },
    {
      step: "Rating rule",
      formula: noMarket
        ? "No sealed comp, so the box is not rated"
        : "DUB if final_score ≥ 1.05, MID if final_score ≥ 0.70, otherwise TRASH",
      substitution: noMarket
        ? "Sealed market demand vs MSRP cannot be scored without a sealed comp"
        : `Sealed market demand vs MSRP. ${finalScore.toFixed(2)} compared with 1.05 and 0.70`,
      result: rating,
      setsVerdict: true,
    },
  ];

  return {
    rating,
    verdictLine: `${rating} — ${summary}`,
    basis: live ? "live" : "catalog",
    packCostSource,
    top4ChaseEv,
    inputs,
    math,
  };
}
