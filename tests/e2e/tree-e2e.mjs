import { createRequire } from "node:module";
import { readFileSync, existsSync } from "node:fs";
import { join, extname } from "node:path";
import { check, finish, expectedError } from "./check.mjs";
const require = createRequire(import.meta.url);
const pw = require(process.argv[2]);
const dir = process.argv[3];
const TYPES = { ".html": "text/html", ".mjs": "text/javascript", ".js": "text/javascript", ".wasm": "application/wasm", ".json": "application/json", ".css": "text/css" };
const CSP = "default-src 'self'; script-src 'self' 'wasm-unsafe-eval' blob:; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'self'; require-trusted-types-for 'script'; trusted-types nwui nwui-sanitize nwui-raw";
const go = (page, path) => page.evaluate(p => { history.pushState({}, "", p); dispatchEvent(new PopStateEvent("popstate")); }, path).then(() => page.waitForTimeout(400));
for (const engine of ["chromium", "firefox", "webkit"]) {
  const browser = await pw[engine].launch();
  for (const force of [false, true]) {
    if (force && engine === "webkit") continue;
    const page = await browser.newPage();
    const errors = [];
    page.on("console", m => { if (m.type() === "error" && !/404/.test(m.text())) errors.push(m.text().slice(0, 110)); });
    page.on("pageerror", e => errors.push("pageerror: " + String(e.message).slice(0, 120)));
    page.on("dialog", d => { errors.push("ALERT FIRED"); d.dismiss(); });
    if (force) await page.addInitScript(() => { delete Element.prototype.setHTML; });
    await page.route("http://app.test/**", r => {
      let p = new URL(r.request().url()).pathname;
      let f = join(dir, p.endsWith("/") ? p + "index.html" : p);
      if (!existsSync(f)) return r.fulfill({ status: 404 });
      return r.fulfill({ status: 200, contentType: TYPES[extname(f)] ?? "application/octet-stream", body: readFileSync(f), headers: { "content-security-policy": CSP } });
    });
    await page.goto("http://app.test/");
    await page.waitForTimeout(2500);
    const q = sel => page.evaluate(s => document.querySelector(s)?.innerHTML ?? "(missing)", sel);
    const home = { static: await q(".raw-static"), reactive: await q(".raw-reactive"), unsafe: await q(".raw-unsafe"), refused: await q(".raw-refused") };
    await go(page, "/rawtree");
    const tree = await page.evaluate(() => {
      const h = document.getElementById("rt-header");
      return { parent: h ? h.parentElement.tagName.toLowerCase() : "(missing)",
        siblings: h ? [...h.parentElement.children].map(e => e.tagName.toLowerCase() + (e.id ? "#" + e.id : "")).join(" ") : "",
        article: document.getElementById("rt-article")?.innerHTML, footer: document.getElementById("rt-footer")?.outerHTML };
    });
    await go(page, "/");
    const leaked = await page.evaluate(() => ["rt-header", "rt-article", "rt-footer"].filter(id => document.getElementById(id)));
    const homeBack = await q(".raw-static");
    await go(page, "/rawtemplate");
    const tpl = { article: await q("article.from-template"), host: await q("#tree-host") };
    await go(page, "/other");
    const tplLeak = await page.evaluate(() => !!document.querySelector("#tree-host, article.from-template"));
    console.log(`\n=== ${engine}${force ? " (fallback forced)" : ""}`);
    console.log(" home:", JSON.stringify(home));
    console.log(" /rawtree:", JSON.stringify(tree));
    console.log(" after leaving /rawtree, leaked:", JSON.stringify(leaked), "| home again:", homeBack.slice(0, 40));
    console.log(" /rawtemplate:", JSON.stringify(tpl), "| leaked after leaving:", tplLeak);
    console.log(" console errors:", errors.length ? [...new Set(errors)].join(" || ") : "none");
    const tag = `${engine}${force ? " fallback" : ""}`;
    check(`${tag}: fragment in place, no wrapper`, tree.parent === "main" && tree.siblings.endsWith("header#rt-header article#rt-article footer#rt-footer"), JSON.stringify(tree));
    check(`${tag}: fragment sanitized`, tree.article === "<p>Para <a>bad link</a></p><ul><li>one</li><li>two</li></ul>" && tree.footer === '<footer id="rt-footer">footer</footer>', JSON.stringify(tree));
    check(`${tag}: fragment removed on route change`, leaked.length === 0, JSON.stringify(leaked));
    check(`${tag}: home renders again`, homeBack.startsWith("<p><b>Raw</b>"), homeBack);
    check(`${tag}: template element content`, tpl.article === '<p>Template <b>body</b><img src="x"></p>', tpl.article);
    check(`${tag}: template fragment`, tpl.host.startsWith("<header><h3>Doc</h3></header><article><p>One</p>"), tpl.host);
    check(`${tag}: template content removed on route change`, !tplLeak);
    check(`${tag}: nothing ran, no unexpected errors`, errors.filter(t => !expectedError(t)).length === 0, errors.join(" || "));
    await page.close();
  }
  await browser.close();
}
finish();
