import { createRequire } from "node:module";
import { readFileSync, existsSync } from "node:fs";
import { join, extname } from "node:path";
const require = createRequire(import.meta.url);
const pw = require(process.argv[2]);
const dir = process.argv[3];
const TYPES = { ".html": "text/html", ".mjs": "text/javascript", ".js": "text/javascript", ".wasm": "application/wasm", ".json": "application/json", ".css": "text/css" };
const base = "default-src 'self'; script-src 'self' 'wasm-unsafe-eval' blob:; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'self'; require-trusted-types-for 'script'; trusted-types nwui nwui-sanitize";
const runs = [
  { name: "strict, no nwui-raw", csp: base },
  { name: "strict + nwui-raw", csp: base + " nwui-raw" },
  { name: "strict + nwui-raw, setHTML removed (forces the fallback)", csp: base + " nwui-raw", force: true },
];
for (const engine of ["chromium", "firefox", "webkit"]) {
  const browser = await pw[engine].launch();
  for (const run of runs) {
    const page = await browser.newPage();
    const logs = [], requests = [];
    page.on("console", m => { if (m.type() === "error" || /trusted|policy|violat/i.test(m.text())) logs.push(m.text().slice(0, 150)); });
    page.on("pageerror", e => logs.push("pageerror: " + String(e.message).slice(0, 150)));
    if (run.force) await page.addInitScript(() => { delete Element.prototype.setHTML; });
    await page.route("http://app.test/**", r => {
      let p = new URL(r.request().url()).pathname; requests.push(p);
      if (p.endsWith("/")) p += "index.html";
      const f = join(dir, p);
      if (!existsSync(f)) return r.fulfill({ status: 404 });
      return r.fulfill({ status: 200, contentType: TYPES[extname(f)] ?? "application/octet-stream", body: readFileSync(f), headers: { "content-security-policy": run.csp } });
    });
    window: {
      await page.goto("http://app.test/");
      // Wait for the app to replace the prerendered page (the raw divs fill in).
      await page.waitForTimeout(2500);
      const divs = await page.evaluate(() => [...document.querySelectorAll("main section > div")].map(d => d.innerHTML));
      const alerted = await page.evaluate(() => window.__alerted ?? false);
      console.log(`${engine.padEnd(8)} | ${run.name}\n   raw divs: ${JSON.stringify(divs)}`);
      if (logs.length) console.log("   console:", [...new Set(logs)].join(" || "));
    }
    await page.close();
  }
  await browser.close();
}
