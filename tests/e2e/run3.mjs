import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { check, finish } from "./check.mjs";
const require = createRequire(import.meta.url);
const pw = require(process.argv[2]);
const here = new URL(".", import.meta.url);
const CSP = "default-src 'self'; script-src 'self'; object-src 'none'; require-trusted-types-for 'script'; trusted-types nwui nwui-sanitize";
const files = { "/": ["text/html", `<!doctype html><meta charset=utf-8><body><script type=module src="/page3.mjs"></script>`],
  "/page3.mjs": ["text/javascript", readFileSync(new URL("page3.mjs", here))],
  "/rawhtml.mjs": ["text/javascript", readFileSync(new URL("../../src/NetWasm.UI.Contrib.RawHtml/build/rawhtml.mjs", here))] };
const results = {};
for (const name of ["chromium", "firefox", "webkit"]) for (const force of [false, true]) {
  const browser = await pw[name].launch(); const page = await browser.newPage();
  const errs = []; let dialogs = 0;
  page.on("dialog", d => { dialogs++; d.dismiss(); });
  page.on("pageerror", e => errs.push(e.message));
  page.on("console", m => { if (m.type() === "error" && !/Content Security|img-src|inline style|Refused to load|blocked the loading/i.test(m.text())) errs.push(m.text().slice(0, 140)); });
  if (force) await page.addInitScript(() => { delete Element.prototype.setHTML; });
  await page.route("http://p10.test/**", r => { const f = files[new URL(r.request().url()).pathname]; return f ? r.fulfill({ status: 200, contentType: f[0], body: f[1], headers: { "content-security-policy": CSP } }) : r.fulfill({ status: 404 }); });
  await page.goto("http://p10.test/");
  await page.waitForFunction(() => window.__results, null, { timeout: 20000 });
  const res = await page.evaluate(() => window.__results);
  results[name + (force ? "-fallback" : "")] = res.cases.map(c => c.own);
  const diffs = res.cases.filter(c => c.same === false);
  console.log(`\n=== ${name} ${browser.version()}${force ? " (setHTML removed: fallback live)" : ""} | native: ${res.native} | cases: ${res.cases.length} | same as native: ${res.cases.filter(c => c.same === true).length} | alerts fired: ${res.fired + dialogs}`);
  for (const d of diffs) console.log("  DIFF", JSON.stringify({ v: d.v, native: d.native, own: d.own }));
  const tag = `${name}${force ? " fallback" : ""}`;
  check(`${tag}: 44 cases ran`, res.cases.length === 44, String(res.cases.length));
  check(`${tag}: nothing ran`, res.fired + dialogs === 0, `${res.fired + dialogs} alerts`);
  check(`${tag}: no errors`, errs.filter(e => !/404|Failed to load resource/.test(e)).length === 0, errs.join(" || "));
  if (res.native) check(`${tag}: fallback matches native except the known safe differences`, diffs.length <= 2, `${diffs.length} differ`);
  if (errs.length) console.log("  errors:", [...new Set(errs)].join(" || "));
  await browser.close();
}
const base = results.chromium;
for (const [k, v] of Object.entries(results)) { const n = v.filter((x, i) => x !== base[i]); check(`fallback output ${k} identical to chromium`, n.length === 0, `${n.length} differ`); console.log(`fallback output ${k} vs chromium: ${n.length ? n.length + " differ" : "identical"}`); if (n.length) v.forEach((x, i) => { if (x !== base[i]) console.log("   ", JSON.stringify({ i, chromium: base[i], [k]: x })); }); }
finish();
