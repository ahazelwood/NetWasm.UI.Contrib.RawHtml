// Prepares a published app for GitHub Pages: sets <base href> to the path the site is served under, copies index.html
// to 404.html (Pages has no SPA fallback, so deep links load the app from the 404 page), adds .nojekyll, and removes
// what browsers don't need (*.dll, *.pdb).
//   node tools/pages.mjs <publish folder> <base path, e.g. /NetWasm.UI.Contrib.RawHtml/>
import { readFileSync, writeFileSync, readdirSync, rmSync, statSync } from "node:fs";
import { join } from "node:path";

const [dir, basePath] = process.argv.slice(2);
if (!dir || !basePath?.startsWith("/") || !basePath.endsWith("/")) {
  console.error("usage: node tools/pages.mjs <publish folder> </base/path/>");
  process.exit(1);
}
const index = join(dir, "index.html");
const html = readFileSync(index, "utf8");
if (!/<base href="[^"]*"\s*\/?>/.test(html)) {
  console.error("index.html has no <base href>");
  process.exit(1);
}
const withBase = html.replace(/<base href="[^"]*"\s*\/?>/, `<base href="${basePath}" />`);
writeFileSync(index, withBase);
writeFileSync(join(dir, "404.html"), withBase);
writeFileSync(join(dir, ".nojekyll"), "");
let removed = 0;
const prune = d => {
  for (const name of readdirSync(d)) {
    const p = join(d, name);
    if (statSync(p).isDirectory()) prune(p);
    else if (/\.(dll|pdb)$/i.test(name)) { rmSync(p); removed++; }
  }
};
prune(dir);
console.log(`pages: base ${basePath}, 404.html, .nojekyll, removed ${removed} .dll/.pdb files`);
