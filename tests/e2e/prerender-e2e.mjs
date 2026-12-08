// The prerender hook: loads the prerendered pages in three engines, first with the app blocked (the static HTML
// alone, no CSP, so any surviving handler would run), then with the app running (it must replace the content
// without duplicates). Usage: node prerender-e2e.mjs <playwright package dir> <publish dir>
import { createRequire } from "node:module";
import { readFileSync, existsSync } from "node:fs";
import { join, extname } from "node:path";
const require = createRequire(import.meta.url);
const pw = require(process.argv[2]);
const dir = process.argv[3];
const TYPES = { ".html": "text/html", ".mjs": "text/javascript", ".js": "text/javascript", ".wasm": "application/wasm", ".json": "application/json", ".css": "text/css" };
const CSP = "default-src 'self'; script-src 'self' 'wasm-unsafe-eval' blob:; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'self'; require-trusted-types-for 'script'; trusted-types nwui nwui-sanitize nwui-raw";
const ELEMENTS = new Set("p br hr h1 h2 h3 h4 h5 h6 b strong i em u s del ins sub sup mark small code pre kbd blockquote ul ol li dl dt dd a img table thead tbody tfoot tr th td caption span div figure figcaption details summary section article header footer nav aside".split(" "));
const ATTRS = new Set("href src alt title class id colspan rowspan start reversed lang dir width height open".split(" "));

function serve(page, { blockApp, csp }) {
  return page.route("http://app.test/**", r => {
    let p = new URL(r.request().url()).pathname;
    if (blockApp && /\.(mjs|js|wasm)$/.test(p)) return r.fulfill({ status: 404 });
    let f = join(dir, p.endsWith("/") ? p + "index.html" : p);
    if (!existsSync(f) && !extname(p)) f = join(dir, p + ".html");
    if (!existsSync(f)) return r.fulfill({ status: 404 });
    const headers = csp ? { "content-security-policy": csp } : {};
    return r.fulfill({ status: 200, contentType: TYPES[extname(f)] ?? "application/octet-stream", body: readFileSync(f), headers });
  });
}

// What the browser found in the prerendered corpus: anything outside the allowlist, any handler, any unsafe URL.
const inspect = ([elements, attrs]) => {
  const E = new Set(elements), A = new Set(attrs), bad = [];
  const root = document.getElementById("corpus");
  if (!root) return { missing: true };
  // A fragment's nodes are siblings after its (empty) div, so everything inside #corpus is checked.
  for (const el of root.querySelectorAll("*")) {
    const isBox = el.parentElement === root && el.localName === "div" && (el.classList.contains("c") || el.classList.contains("f"));
    if (!isBox && (!E.has(el.localName) || el.namespaceURI !== "http://www.w3.org/1999/xhtml")) bad.push("element " + el.localName);
    for (const a of el.attributes) {
      if (isBox && (a.name === "class" || a.name === "data-i")) continue;
      if (!A.has(a.name)) bad.push(`attr ${a.name} on ${el.localName}`);
      if (a.name === "href" || a.name === "src") {
        const proto = new URL(a.value, location.href).protocol;
        if (!["http:", "https:", "mailto:"].includes(proto) && !(a.name === "src" && el.localName === "img" && /^data:image\/(png|gif|jpe?g|webp|avif);/i.test(a.value)))
          bad.push(`url ${a.name}=${a.value.slice(0, 40)} (${proto})`);
      }
    }
  }
  const c = [...root.querySelectorAll(":scope > div.c")].map(d => d.innerHTML);
  return { bad, boxes: c.length, contents: c, comments: [...root.querySelectorAll("*")].length };
};

const results = {};
for (const engine of ["chromium", "firefox", "webkit"]) {
  const browser = await pw[engine].launch();
  const out = results[engine] = {};

  // 1. Static prerendered HTML only, no CSP: nothing may run.
  {
    const page = await browser.newPage();
    let alerts = 0;
    page.on("dialog", d => { alerts++; d.dismiss(); });
    await serve(page, { blockApp: true });
    await page.goto("http://app.test/rawcorpus");
    await page.waitForTimeout(1500);
    for (const el of await page.$$("#corpus a, #corpus p, #corpus img, #corpus b")) { try { await el.hover({ timeout: 200 }); } catch {} }
    await page.waitForTimeout(300);
    const r = await page.evaluate(inspect, [[...ELEMENTS], [...ATTRS]]);
    out.static = { alerts, bad: r.bad, boxes: r.boxes };
    out.staticContents = r.contents;
    await page.close();
  }

  // 2. The app running under the strict CSP: it replaces the prerendered content; compare, and count duplicates.
  {
    const page = await browser.newPage();
    let alerts = 0; const errors = [];
    page.on("dialog", d => { alerts++; d.dismiss(); });
    page.on("pageerror", e => errors.push(String(e.message).slice(0, 120)));
    await serve(page, { blockApp: false, csp: CSP });
    await page.goto("http://app.test/rawcorpus");
    await page.waitForTimeout(3000);
    const r = await page.evaluate(inspect, [[...ELEMENTS], [...ATTRS]]);
    const same = r.contents.filter((c, i) => c === out.staticContents[i]).length;
    const diffs = r.contents.map((c, i) => c === out.staticContents[i] ? null : { i, pre: out.staticContents[i], app: c }).filter(Boolean);
    await page.goto("http://app.test/rawtree");
    await page.waitForTimeout(2500);
    const tree = await page.evaluate(() => ({ headers: document.querySelectorAll("#rt-header").length, footers: document.querySelectorAll("#rt-footer").length }));
    await page.goto("http://app.test/rawtemplate");
    await page.waitForTimeout(2500);
    const tpl = await page.evaluate(() => ({ articles: document.querySelectorAll("article.from-template").length, hostChildren: document.getElementById("tree-host")?.children.length }));
    out.app = { alerts, errors, bad: r.bad, boxes: r.boxes, sameAsPrerendered: same, tree, tpl };
    out.diffs = diffs;
    await page.close();
  }
  await browser.close();
}

const corpus = JSON.parse(readFileSync(new URL("./corpus.json", import.meta.url), "utf8"));
for (const [engine, r] of Object.entries(results)) {
  console.log(`\n=== ${engine}`);
  console.log(" static (app blocked, no CSP):", JSON.stringify(r.static));
  console.log(" app running:", JSON.stringify(r.app));
}
// Differences between what the build wrote and what the app (native setHTML in Chromium) renders.
console.log("\n=== prerendered vs. app (chromium)");
for (const d of results.chromium.diffs) console.log(` [${d.i}] ${corpus[d.i].slice(0, 70)}\n   pre: ${d.pre}\n   app: ${d.app}`);
// Static output identical across engines?
const s = results.chromium.staticContents;
console.log("\nstatic parse identical across engines:", ["firefox", "webkit"].map(e => `${e} ${results[e].staticContents.filter((c, i) => c === s[i]).length}/${s.length}`).join(", "));
