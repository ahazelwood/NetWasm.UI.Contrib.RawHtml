// Counterfactual for the unsafe prerender path: the same mistakes pasted into the page as raw strings.
import { createRequire } from "node:module";
const pw = createRequire(import.meta.url)(process.argv[2]);
const cases = ["<p>before</p><!-- never closed", "<textarea>never closed", "<title>never closed", "<plaintext><b>rest</b>", "<script><!--<script>x = 2"];
const browser = await pw.chromium.launch();
const page = await browser.newPage();
for (const c of cases) {
  await page.setContent(`<!doctype html><body><div id="app"><!--nwui:prerender--><div>${c}</div><div id="u-end">end</div><!--/nwui:prerender--></div><script type="module" src="/app.mjs"></script></body>`);
  const r = await page.evaluate(() => ({ end: !!document.getElementById("u-end"), moduleScript: !!document.querySelector("script[type=module]") }));
  console.log(JSON.stringify(c).padEnd(36), JSON.stringify(r));
}
await browser.close();
