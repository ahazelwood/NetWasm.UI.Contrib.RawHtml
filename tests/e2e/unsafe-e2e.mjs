// Unsafe forms in prerendered pages (/rawunsafe). Usage: node unsafe-e2e.mjs <playwright dir> <publish dir> [off]
// With "off", the publish was built with NetWasmUIContribRawHtmlPrerenderUnsafe=false: every unsafe box must be empty.
import { createRequire } from "node:module";
import { readFileSync, existsSync } from "node:fs";
import { join, extname } from "node:path";
const require = createRequire(import.meta.url);
const pw = require(process.argv[2]);
const dir = process.argv[3];
const off = process.argv[4] === "off";
const TYPES = { ".html": "text/html", ".mjs": "text/javascript", ".js": "text/javascript", ".wasm": "application/wasm", ".json": "application/json", ".css": "text/css" };
const CSP = "default-src 'self'; script-src 'self' 'wasm-unsafe-eval' blob:; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'self'; require-trusted-types-for 'script'; trusted-types nwui nwui-sanitize nwui-raw";
const BOXES = ["u-svg", "u-style", "u-comment", "u-textarea", "u-title", "u-plaintext", "u-script", "u-script2", "u-stray", "u-form", "u-frag"];

const serve = (page, blockApp, csp) => page.route("http://app.test/**", r => {
  let p = new URL(r.request().url()).pathname;
  if (blockApp && /\.(mjs|js|wasm)$/.test(p)) return r.fulfill({ status: 404 });
  let f = join(dir, p.endsWith("/") ? p + "index.html" : p);
  if (!existsSync(f) && !extname(p)) f = join(dir, p + ".html");
  if (!existsSync(f)) return r.fulfill({ status: 404 });
  return r.fulfill({ status: 200, contentType: TYPES[extname(f)] ?? "application/octet-stream", body: readFileSync(f), headers: csp ? { "content-security-policy": csp } : {} });
});

const snapshot = boxes => {
  const out = {};
  for (const b of boxes) {
    const el = document.querySelector("." + b);
    out[b] = el ? (b === "u-frag" ? el.parentElement.innerHTML.match(/<div class="u-frag">[\s\S]*?(?=<div id="u-end")/)?.[0] ?? el.outerHTML : el.innerHTML) : "(missing)";
  }
  return {
    boxes: out,
    end: !!document.getElementById("u-end"),
    endInsideBox: !!document.querySelector("[class^=u-] #u-end"),
    moduleScript: !!document.querySelector('script[type=module][src="/app.mjs"]'),
    marker: document.documentElement.outerHTML.includes("<!--/nwui:prerender-->"),
    ran: window.__ranPrerendered ?? null,
    circle: !!document.querySelector(".u-svg svg circle"),
  };
};

const raw = readFileSync(join(dir, "rawunsafe.html"), "utf8");
const a = raw.indexOf("<!--nwui:prerender-->"), b = raw.indexOf("<!--/nwui:prerender-->");
console.log("prerendered markup of the unsafe section:\n" + raw.slice(a, b).replace(/^[\s\S]*?(<section id="unsafe")/, "$1").slice(0, 1600) + "\n");

for (const engine of ["chromium", "firefox", "webkit"]) {
  const browser = await pw[engine].launch();
  const page = await browser.newPage();
  await serve(page, true, null);
  await page.goto("http://app.test/rawunsafe");
  await page.waitForTimeout(800);
  const pre = await page.evaluate(snapshot, BOXES);
  await page.close();

  const app = await browser.newPage();
  const errors = [];
  app.on("pageerror", e => errors.push(String(e.message).slice(0, 100)));
  await serve(app, false, CSP);
  await app.goto("http://app.test/rawunsafe");
  await app.waitForTimeout(3000);
  const after = await app.evaluate(snapshot, BOXES);
  const started = await app.evaluate(() => ({ prerenderMarkGone: !document.querySelector("[data-nwui-prerender]"), appOnlyScript: !!document.querySelector(".u-script script"), units: document.querySelectorAll("#u-end").length }));
  await browser.close();

  console.log(`=== ${engine}${off ? " (unsafe prerendering off)" : ""}`);
  console.log(" static page:", JSON.stringify({ end: pre.end, endInsideBox: pre.endInsideBox, moduleScript: pre.moduleScript, marker: pre.marker, scriptRan: pre.ran, svgCircle: pre.circle }));
  console.log(" static boxes:", JSON.stringify(pre.boxes));
  console.log(" app started:", JSON.stringify(started), "| errors:", errors.length ? errors.join(" || ") : "none", "| script ran:", after.ran);
  const same = BOXES.filter(x => pre.boxes[x] === after.boxes[x]);
  console.log(` app content same as prerendered: ${same.length}/${BOXES.length}; differ: ${BOXES.filter(x => !same.includes(x)).map(x => `${x} pre=${pre.boxes[x]} app=${after.boxes[x]}`).join(" | ") || "none"}`);
}
