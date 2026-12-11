// The browser module's API (api-page.mjs) in Chromium, Firefox and WebKit, with native setHTML and with the fallback,
// under strict CSPs with and without nwui-raw / nwui-sanitize.
// node tests/e2e/api3.mjs <path to playwright>
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { check, finish } from "./check.mjs";
const pw = createRequire(import.meta.url)(process.argv[2]);
const here = new URL(".", import.meta.url);
// img-src allows http://tracker.test, so that the test can see which images the browser requests.
const imgSrc = "; img-src 'self' data: http://tracker.test";
const base = "default-src 'self'; script-src 'self' 'unsafe-inline'; object-src 'none'" + imgSrc + "; require-trusted-types-for 'script'; trusted-types nwui";
const runs = [
  { name: "nwui-sanitize nwui-raw", tt: " nwui-sanitize nwui-raw", raw: true, sanitize: true },
  { name: "nwui-sanitize only", tt: " nwui-sanitize", raw: false, sanitize: true },
  { name: "neither", tt: "", raw: false, sanitize: false },
  // No Trusted Types at all, and window.trustedTypes clobbered by an element (see the init script below).
  { name: "no Trusted Types, trustedTypes clobbered", csp: "default-src 'self'; script-src 'self' 'unsafe-inline'; object-src 'none'" + imgSrc,
    raw: true, sanitize: true, clobberTT: true },
];
const page = r => `<!doctype html><meta charset=utf-8><body><script>window.__rawAllowed=${r.raw};window.__sanitizeAllowed=${r.sanitize};window.__clobberTT=${!!r.clobberTT}</script><script type=module src="/api-page.mjs"></script>`;
const files = { "/api-page.mjs": readFileSync(new URL("api-page.mjs", here)),
  "/rawhtml.mjs": readFileSync(new URL("../../src/NetWasm.UI.Contrib.RawHtml/build/rawhtml.mjs", here)) };
for (const engine of ["chromium", "firefox", "webkit"]) {
  const browser = await pw[engine].launch();
  for (const run of runs) for (const force of [false, true]) {
    const tab = await browser.newPage();
    const pageErrors = [];
    tab.on("pageerror", e => pageErrors.push(e.message));
    if (force) await tab.addInitScript(() => { delete Element.prototype.setHTML; });
    // What window.trustedTypes is in a browser without Trusted Types once an element has id="trustedTypes".
    if (run.clobberTT) await tab.addInitScript(() => Object.defineProperty(window, "trustedTypes",
      { configurable: true, get: () => document.getElementById("trustedTypes") ?? undefined }));
    await tab.route("http://api.test/**", r => {
      const path = new URL(r.request().url()).pathname;
      const body = path === "/" ? page(run) : files[path];
      if (!body) return r.fulfill({ status: 404 });
      return r.fulfill({ status: 200, contentType: path === "/" ? "text/html" : "text/javascript", body,
        headers: { "content-security-policy": run.csp ?? base + run.tt } });
    });
    const images = [];
    await tab.route("http://tracker.test/**", r => { images.push(new URL(r.request().url()).pathname); return r.fulfill({ status: 404 }); });
    await tab.goto("http://api.test/");
    const tag = `${engine}${force ? " fallback" : ""} | ${run.name}`;
    const done = await tab.waitForFunction(() => window.__results, null, { timeout: 15000 }).then(() => true, () => false);
    check(`${tag}: the page ran to the end`, done, pageErrors.join(" || "));
    for (const r of done ? await tab.evaluate(() => window.__results) : []) check(`${tag}: ${r.name}`, r.ok, r.detail);
    check(`${tag}: no page errors`, pageErrors.length === 0, pageErrors.join(" || "));
    if (done && run.sanitize) {
      // Images: a refused remote image is never requested, not even while sanitizing; an allowed one is.
      await tab.waitForTimeout(300);
      check(`${tag}: refused remote images are never requested`, !images.some(p => p.startsWith("/refused")), images.join());
      check(`${tag}: allowed remote images are requested`, images.includes("/allowed.png"), images.join());
    }
    await tab.close();
  }
  await browser.close();
}
finish();
