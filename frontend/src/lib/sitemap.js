import { FEATURED_BOXES } from "./boxMath.js";
import { SITE } from "../routes.js";

function xmlEscape(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * Newest observation date on a ledger, as YYYY-MM-DD.
 * Returns null when every input date is missing. Never uses the build clock.
 */
export function lastmodFromInputs(inputs) {
  let newest = null;
  for (const input of inputs || []) {
    if (!input || !input.date) continue;
    const time = Date.parse(input.date);
    if (Number.isNaN(time)) continue;
    if (!newest || time > newest.time) newest = { time, raw: String(input.date) };
  }
  if (!newest) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(newest.raw)) return newest.raw;
  return newest.raw.slice(0, 10);
}

function locFor(path) {
  if (path === "/") return `${SITE}/`;
  return `${SITE}${path}`;
}

/**
 * @param {Array} routeList
 * @param {Record<string, string | null | undefined>} lastmodByPath
 */
export function buildSitemap(routeList, lastmodByPath = {}) {
  const urls = [];
  for (const route of routeList) {
    if (!route.index) continue;
    if (route.path === "/box/:slug") {
      for (const box of FEATURED_BOXES) {
        urls.push(`/box/${box.slug}`);
      }
      continue;
    }
    if (route.path.includes(":")) continue;
    urls.push(route.path);
  }

  const body = urls.map((path) => {
    const lastmod = lastmodByPath[path];
    const loc = `    <loc>${xmlEscape(locFor(path))}</loc>`;
    if (lastmod) {
      return `  <url>\n${loc}\n    <lastmod>${xmlEscape(lastmod)}</lastmod>\n  </url>`;
    }
    return `  <url>\n${loc}\n  </url>`;
  }).join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`;
}

export function buildRobots() {
  return [
    "User-agent: *",
    "Allow: /",
    "Disallow: /admin",
    `Sitemap: ${SITE}/sitemap.xml`,
    "",
  ].join("\n");
}
