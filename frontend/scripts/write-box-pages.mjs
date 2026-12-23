import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { FEATURED_BOXES, computeLedger, formatMoney, formatObserved } from "../src/lib/boxMath.js";
import { buildRobots, buildSitemap, lastmodFromInputs } from "../src/lib/sitemap.js";
import { SITE, routes } from "../src/routes.js";

const frontendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const repoRoot = path.resolve(frontendRoot, "..");
const publicDir = path.join(frontendRoot, "public");
const buildDir = path.join(frontendRoot, "build");

function esc(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function absolute(urlPath) {
  return urlPath === "/" ? `${SITE}/` : `${SITE}${urlPath}`;
}

function gitLastmod(file) {
  if (!file) return null;
  try {
    const out = execFileSync("git", ["log", "-1", "--format=%cs", "--", file], {
      cwd: repoRoot,
      encoding: "utf8",
    }).trim();
    return /^\d{4}-\d{2}-\d{2}$/.test(out) ? out : null;
  } catch {
    return null;
  }
}

function dateCell(input) {
  if (!input.source || !String(input.source).trim()) {
    throw new Error(`Ledger input "${input.name}" has no source`);
  }
  if (input.name === "Community pulls") return "Live count at build";
  if (input.date) return `as of ${formatObserved(input.date)}`;
  return "Catalog figure, no observation date";
}

function boxesLinks() {
  const items = [
    `<a href="/boxes">All boxes</a>`,
    ...FEATURED_BOXES.map((box) => `<a href="/box/${box.slug}">${esc(box.name)}</a>`),
  ];
  return `<p>Boxes</p><ul>${items.map((item) => `<li>${item}</li>`).join("")}</ul>`;
}

function boxesIndexHtml() {
  const cards = FEATURED_BOXES.map((box) => (
    `<li><a href="/box/${box.slug}">${esc(box.sport)} ${esc(box.name)} ${esc(formatMoney(box.retailPrice))} Full math</a></li>`
  )).join("");
  return `<main><h1>Box math</h1><p>Five flagship boxes. Open one for the full score math, every input, and where each number came from.</p><ul>${cards}</ul></main>`;
}

function boxHtml(box, ledger) {
  for (const input of ledger.inputs) dateCell(input);
  const pulls = ledger.inputs.find((input) => input.name === "Community pulls");
  if (!pulls || dateCell(pulls) !== "Live count at build") {
    throw new Error(`Community pulls on ${box.slug} must be labeled Live count at build`);
  }
  const mathRows = ledger.math.map((row) => (
    `<tr><td>${esc(row.step)}</td><td>${esc(row.formula)}</td><td>${esc(row.substitution)}</td><td>${esc(row.result)}</td><td>${row.setsVerdict ? "Yes" : "No"}</td></tr>`
  )).join("");
  const inputRows = ledger.inputs.map((input) => (
    `<tr><td>${esc(input.name)}</td><td>${esc(input.value)}</td><td>${esc(input.source)}</td><td>${esc(dateCell(input))}</td></tr>`
  )).join("");
  return `<main>
<p><a href="/boxes">All boxes</a></p>
<p>${esc(box.sport)}</p>
<h1>${esc(box.name)}</h1>
<p>${esc(ledger.verdictLine)}</p>
<table>
<caption>Score math</caption>
<thead><tr><th>Step</th><th>Formula</th><th>Substituted</th><th>Result</th><th>Sets the verdict</th></tr></thead>
<tbody>${mathRows}</tbody>
</table>
<table>
<caption>Inputs</caption>
<thead><tr><th>Input</th><th>Value</th><th>Source</th><th>Date</th></tr></thead>
<tbody>${inputRows}</tbody>
</table>
</main>`;
}

function plainHtml(route) {
  return `<main><h1>${esc(route.title)}</h1><p>${esc(route.description)}</p>${route.index ? boxesLinks() : ""}</main>`;
}

function replaceTag(html, pattern, replacement) {
  if (!pattern.test(html)) {
    throw new Error(`Missing head tag: ${pattern}`);
  }
  return html.replace(pattern, replacement);
}

function applyHead(template, page) {
  let html = template;
  html = replaceTag(html, /<title>[^<]*<\/title>/, `<title>${esc(page.title)}</title>`);
  html = replaceTag(
    html,
    /<meta name="description" content="[^"]*"\s*\/?>/,
    `<meta name="description" content="${esc(page.description)}" />`,
  );
  html = replaceTag(
    html,
    /<meta property="og:url" content="[^"]*"\s*\/?>/,
    `<meta property="og:url" content="${esc(absolute(page.path))}" />`,
  );
  html = replaceTag(
    html,
    /<meta property="og:title" content="[^"]*"\s*\/?>/,
    `<meta property="og:title" content="${esc(page.title)}" />`,
  );
  html = replaceTag(
    html,
    /<meta property="og:description" content="[^"]*"\s*\/?>/,
    `<meta property="og:description" content="${esc(page.description)}" />`,
  );
  html = replaceTag(
    html,
    /<meta property="og:image" content="[^"]*"\s*\/?>/,
    `<meta property="og:image" content="${esc(page.image)}" />`,
  );
  html = replaceTag(
    html,
    /<meta name="twitter:title" content="[^"]*"\s*\/?>/,
    `<meta name="twitter:title" content="${esc(page.title)}" />`,
  );
  html = replaceTag(
    html,
    /<meta name="twitter:description" content="[^"]*"\s*\/?>/,
    `<meta name="twitter:description" content="${esc(page.description)}" />`,
  );
  html = replaceTag(
    html,
    /<meta name="twitter:image" content="[^"]*"\s*\/?>/,
    `<meta name="twitter:image" content="${esc(page.image)}" />`,
  );
  if (html.includes('rel="canonical"')) {
    throw new Error("Template still has a canonical link; the writer inserts one per page");
  }
  const extra = [];
  if (!page.robots) {
    extra.push(`<link rel="canonical" href="${esc(absolute(page.path))}" />`);
  }
  if (page.robots) {
    extra.push(`<meta name="robots" content="${esc(page.robots)}" />`);
  }
  if (page.jsonLd) {
    extra.push(`<script type="application/ld+json">${JSON.stringify(page.jsonLd).replace(/</g, "\\u003c")}</script>`);
  }
  html = html.replace("</head>", `        ${extra.join("\n        ")}\n    </head>`);
  if (!html.includes('<div id="root">')) {
    throw new Error('Built index.html has no <div id="root">');
  }
  html = html.replace(/<div id="root">\s*<\/div>/, `<div id="root">${page.root}</div>`);
  if (html.includes("<noscript>") && html.includes(page.root) && html.indexOf("<noscript>") < html.indexOf(page.root.slice(0, 20))) {
    const noscript = html.slice(html.indexOf("<noscript>"), html.indexOf("</noscript>"));
    if (noscript.includes("Score math") || noscript.includes(page.title) && page.root.includes("Score math") && noscript.includes("Score math")) {
      throw new Error("Ledger was written into noscript");
    }
  }
  if (page.image.includes("icon-512")) {
    throw new Error("og:image must not be icon-512");
  }
  return html;
}

function ledgerFor(box) {
  const ledger = computeLedger(box, null);
  for (const input of ledger.inputs) dateCell(input);
  return ledger;
}

function lastmodMap() {
  const map = {};
  for (const route of routes) {
    if (!route.index || route.path.includes(":")) continue;
    const date = gitLastmod(route.file);
    if (date) map[route.path] = date;
  }
  for (const box of FEATURED_BOXES) {
    const date = lastmodFromInputs(ledgerFor(box).inputs);
    if (date) map[`/box/${box.slug}`] = date;
  }
  return map;
}

function pages() {
  const list = [];
  for (const route of routes) {
    if (route.path === "/box/:slug") {
      for (const box of FEATURED_BOXES) {
        const ledger = ledgerFor(box);
        list.push({
          path: `/box/${box.slug}`,
          title: `${box.name} — Rip N' Flip`,
          description: `Full score math for ${box.name}: every input, its source, its date, and the verdict.`,
          image: `${SITE}/og/${box.slug}.png`,
          robots: null,
          root: boxHtml(box, ledger),
          jsonLd: {
            "@context": "https://schema.org",
            "@type": "Review",
            author: { "@type": "Organization", name: "Rip N' Flip" },
            itemReviewed: { "@type": "Product", name: box.name },
            reviewBody: ledger.verdictLine,
          },
        });
      }
      continue;
    }
    if (route.path.includes(":")) continue;
    if (!route.index && route.robots !== "noindex") continue;
    list.push({
      path: route.path,
      title: route.title,
      description: route.description,
      image: `${SITE}/og/site.png`,
      robots: route.robots || null,
      root: route.path === "/boxes" ? boxesIndexHtml() : plainHtml(route),
      jsonLd: null,
    });
  }
  return list;
}

function assertFooter(html) {
  if (html.includes('rel="canonical"')) {
    throw new Error("public/index.html still has rel=canonical");
  }
  if (!html.includes('href="/boxes"')) {
    throw new Error("public/index.html is missing the /boxes footer link");
  }
  for (const box of FEATURED_BOXES) {
    if (!html.includes(`href="/box/${box.slug}"`)) {
      throw new Error(`public/index.html is missing /box/${box.slug}`);
    }
  }
  const footer = html.slice(html.indexOf("<footer"), html.indexOf("</footer>"));
  if (/sr-only|aria-hidden|display:\s*none|hidden/.test(footer)) {
    throw new Error("Boxes footer is hidden");
  }
}

function assertPng(file) {
  const buf = fs.readFileSync(file);
  const width = buf.readUInt32BE(16);
  const height = buf.readUInt32BE(20);
  if (width !== 1200 || height !== 630) {
    throw new Error(`${file} is ${width}x${height}, expected 1200x630`);
  }
}

let ogStepRan = false;

function ogCardNames() {
  return ["site.png", ...FEATURED_BOXES.map((box) => `${box.slug}.png`)];
}

function ogCardsReady(ogDir) {
  return ogCardNames().every((name) => {
    const file = path.join(ogDir, name);
    if (!fs.existsSync(file)) return false;
    try {
      assertPng(file);
      return true;
    } catch {
      return false;
    }
  });
}

function generateOgOnce() {
  if (ogStepRan) throw new Error("Open Graph images ran twice in one build");
  ogStepRan = true;
  const ogDir = path.join(publicDir, "og");
  // Committed cards are already 1200x630. Use them as-is so the production build
  // does not need Python, Pillow, or the local font files.
  if (ogCardsReady(ogDir)) {
    console.log("og images: using committed 1200x630 cards");
    return;
  }
  try {
    execFileSync("python3", [path.join(frontendRoot, "scripts", "og_cards.py"), ogDir], {
      stdio: "inherit",
    });
  } catch (error) {
    throw new Error(`Open Graph images are missing or the wrong size, and python3 could not write them: ${error.message}`);
  }
}

function assertShell(html) {
  if (!/<div id="root">\s*<\/div>/.test(html)) {
    throw new Error("Shell #root is not empty");
  }
  if (html.includes('rel="canonical"')) {
    throw new Error("Shell must not include a canonical link");
  }
  if (html.includes('"@type":"Review"') || html.includes('"@type": "Review"')) {
    throw new Error("Shell must not include Review JSON-LD");
  }
}

function writeAssets() {
  const indexHtml = fs.readFileSync(path.join(publicDir, "index.html"), "utf8");
  assertFooter(indexHtml);
  const ogDir = path.join(publicDir, "og");
  generateOgOnce();
  for (const name of ogCardNames()) {
    assertPng(path.join(ogDir, name));
  }
  const xml = buildSitemap(routes, lastmodMap());
  const robots = buildRobots();
  fs.writeFileSync(path.join(publicDir, "sitemap.xml"), xml);
  fs.writeFileSync(path.join(publicDir, "robots.txt"), robots);
  return { xml, robots };
}

function outputFile(urlPath) {
  if (urlPath === "/") return path.join(buildDir, "index.html");
  return path.join(buildDir, urlPath.replace(/^\//, ""), "index.html");
}

function writeHtml() {
  const templatePath = path.join(buildDir, "index.html");
  if (!fs.existsSync(templatePath)) {
    throw new Error("build/index.html is missing. Run craco build first.");
  }
  const template = fs.readFileSync(templatePath, "utf8");
  assertShell(template);
  fs.writeFileSync(path.join(buildDir, "_shell.html"), template);
  const { xml, robots } = writeAssets();
  fs.mkdirSync(path.join(buildDir, "og"), { recursive: true });
  for (const name of fs.readdirSync(path.join(publicDir, "og"))) {
    fs.copyFileSync(path.join(publicDir, "og", name), path.join(buildDir, "og", name));
  }
  fs.writeFileSync(path.join(buildDir, "sitemap.xml"), xml);
  fs.writeFileSync(path.join(buildDir, "robots.txt"), robots);
  for (const page of pages()) {
    const html = applyHead(template, page);
    if (page.robots && html.includes('rel="canonical"')) {
      throw new Error(`noindex page ${page.path} still has a canonical link`);
    }
    if (page.path.startsWith("/box/") && !html.includes(page.jsonLd.reviewBody.slice(0, 12))) {
      throw new Error(`Box HTML missing verdict for ${page.path}`);
    }
    const file = outputFile(page.path);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, html);
    console.log(page.path, "->", path.relative(frontendRoot, file));
  }
}

writeHtml();
