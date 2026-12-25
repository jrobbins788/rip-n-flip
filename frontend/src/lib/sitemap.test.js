import fs from "fs";
import path from "path";
import { FEATURED_BOXES } from "./boxMath";
import { routes } from "../routes";
import { buildRobots, buildSitemap, lastmodFromInputs } from "./sitemap";

function locs(xml) {
  return [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);
}

describe("sitemap and robots", () => {
  test("sitemap lists indexable routes and the five box urls", () => {
    const xml = buildSitemap(routes, {});
    const found = locs(xml);
    const indexable = routes
      .filter((route) => route.index && !route.path.includes(":"))
      .map((route) => (route.path === "/" ? "https://www.ripnflipapp.com/" : `https://www.ripnflipapp.com${route.path}`));
    const boxes = FEATURED_BOXES.map((box) => `https://www.ripnflipapp.com/box/${box.slug}`);
    expect(found).toEqual([...indexable.slice(0, indexable.indexOf("https://www.ripnflipapp.com/boxes") + 1), ...boxes, ...indexable.slice(indexable.indexOf("https://www.ripnflipapp.com/boxes") + 1)]);
    expect(found).toHaveLength(indexable.length + 5);
  });

  test("noindex paths are absent", () => {
    const xml = buildSitemap(routes, {});
    for (const route of routes.filter((item) => item.index === false)) {
      expect(xml.includes(`https://www.ripnflipapp.com${route.path}`)).toBe(false);
    }
    expect(xml.includes("/login")).toBe(false);
    expect(xml.includes("/admin")).toBe(false);
  });

  test("robots leaves noindex pages crawlable and does not mention /api", () => {
    const robots = buildRobots();
    expect(robots.includes("/api")).toBe(false);
    for (const blocked of ["/login", "/register", "/vault", "/sell", "/payment-success", "/chat"]) {
      expect(robots.includes(blocked)).toBe(false);
    }
    expect(robots.includes("Disallow: /admin")).toBe(true);
    expect(robots).toBe("User-agent: *\nAllow: /\nDisallow: /admin\nSitemap: https://www.ripnflipapp.com/sitemap.xml\n");
  });

  test("the rewrite fallback is _shell.html, not build/index.html", () => {
    const vercel = JSON.parse(fs.readFileSync(path.join(__dirname, "../../vercel.json"), "utf8"));
    const destinations = vercel.rewrites.map((rule) => rule.destination);
    expect(destinations).toEqual(["/_shell.html"]);
    expect(destinations).not.toContain("/index.html");
    expect(vercel.trailingSlash).toBe(false);
  });

  test("lastmod uses the newest input date and omits undated ledgers", () => {
    const dated = lastmodFromInputs([
      { date: null },
      { date: "2026-01-02" },
      { date: "2026-01-15" },
    ]);
    expect(dated).toBe("2026-01-15");
    const xml = buildSitemap(routes, { "/box/prizm-bball-hobby": dated });
    expect(xml).toMatch(/<loc>https:\/\/www\.ripnflipapp\.com\/box\/prizm-bball-hobby<\/loc>\n\s*<lastmod>2026-01-15<\/lastmod>/);

    expect(lastmodFromInputs([{ date: null }, { date: null }])).toBe(null);
    const undated = buildSitemap(routes, {});
    expect(undated).not.toMatch(/box\/prizm-bball-hobby<\/loc>\n\s*<lastmod>/);
  });
});
