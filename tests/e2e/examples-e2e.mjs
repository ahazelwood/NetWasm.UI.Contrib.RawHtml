// The examples app (samples/Examples), served the way GitHub Pages serves it: under a sub-path, with 404.html for
// unknown paths. Every page in Chromium, Firefox and WebKit, with native setHTML and with the fallback.
// node tests/e2e/examples-e2e.mjs <path to playwright> <publish folder, after tools/pages.mjs> <base path>
import { createRequire } from "node:module";
import { readFileSync, existsSync, statSync } from "node:fs";
import { join, extname } from "node:path";
import { check, finish } from "./check.mjs";
const pw = createRequire(import.meta.url)(process.argv[2]);
const dir = process.argv[3];
const basePath = process.argv[4] ?? "/NetWasm.UI.Contrib.RawHtml/";
const origin = "http://pages.test";
const TYPES = { ".html": "text/html", ".mjs": "text/javascript", ".js": "text/javascript", ".wasm": "application/wasm",
  ".json": "application/json", ".css": "text/css", ".svg": "image/svg+xml", ".txt": "text/plain; charset=utf-8" };

for (const engine of ["chromium", "firefox", "webkit"]) for (const force of [false, true]) {
  const browser = await pw[engine].launch();
  const page = await browser.newPage();
  const tag = `${engine}${force ? " fallback" : ""}`;
  const errors = [], external = []; let dialogs = 0, documents = 0;
  page.on("dialog", d => { dialogs++; d.dismiss(); });
  // 404s are checked by URL below; the browser's "Failed to load resource" messages don't say which.
  const notFound = [];
  page.on("response", r => { if (r.status() === 404 && r.request().resourceType() !== "document") notFound.push(new URL(r.url()).pathname); });
  page.on("console", m => { if (m.type() === "error" && !/^Failed to load resource/.test(m.text())) errors.push(m.text().slice(0, 200)); });
  page.on("pageerror", e => errors.push("pageerror: " + e.message.slice(0, 200)));
  if (force) await page.addInitScript(() => { delete Element.prototype.setHTML; });
  // Other sites: recorded and refused. (Only http(s): WebKit would also route the runtime's blob: module.)
  await page.route(u => /^https?:/.test(u.href) && u.origin !== origin, r => { external.push(r.request().url()); return r.fulfill({ status: 404 }); });
  await page.route(origin + "/**", r => {
    const url = new URL(r.request().url());
    if (r.request().resourceType() === "document") documents++;
    let p = url.pathname;
    if (!p.startsWith(basePath)) return r.fulfill({ status: 404, body: "outside the site" });
    p = p.slice(basePath.length) || "index.html";
    const f = join(dir, p);
    if (existsSync(f) && statSync(f).isFile()) return r.fulfill({ status: 200, contentType: TYPES[extname(f)] ?? "application/octet-stream", body: readFileSync(f) });
    // Like GitHub Pages: unknown paths get 404.html, with status 404.
    return r.fulfill({ status: 404, contentType: "text/html", body: readFileSync(join(dir, "404.html")) });
  });
  const ready = sel => page.waitForSelector(sel, { timeout: 20000 }).then(() => true, () => false);
  const text = sel => page.$eval(sel, e => e.textContent.trim()).catch(() => null);
  const html = sel => page.$eval(sel, e => e.innerHTML).catch(() => null);
  const at = () => page.evaluate(() => location.pathname + location.hash);

  const nav = slug => page.click(`.examples-nav a[href="${basePath}${slug}"]`);
  const title = () => page.title();
  // Each example page shows its demo's real source file next to it.
  const source = async (caption, snippet) => {
    const ok = await page.waitForFunction(([c, s]) => [...document.querySelectorAll(".sources .code")].some(e =>
      e.querySelector(".code-caption")?.textContent === c && e.querySelector("pre")?.textContent.includes(s)),
      [caption, snippet], { timeout: 20000 }).then(() => true, () => false);
    check(`${tag}: ${caption}: its source is shown`, ok);
  };
  // No sideways scrolling (the header brand once overflowed the sidebar).
  const fits = async what => {
    for (const width of [1280, 375]) {
      await page.setViewportSize({ width, height: 800 });
      const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      check(`${tag}: ${what} fits at ${width}px`, over <= 0, `${over}px wider`);
    }
    await page.setViewportSize({ width: 1280, height: 800 });
  };

  // Overview
  await page.goto(origin + basePath);
  check(`${tag}: the app starts under ${basePath}`, await ready(".overview .example-grid a"), await page.content().then(c => c.slice(0, 300)));
  check(`${tag}: overview: six example cards`, (await page.$$(".example-grid .example-card")).length === 6);
  check(`${tag}: overview: title`, await title() === "NwUi.Contrib.RawHtml – sanitized raw HTML for NetWasm.UI", await title());
  await fits("the overview");
  // The footer links the docs for AI coding agents, published next to the site by CI.
  const llms = await page.$eval('.site-footer a[href="llms.txt"]', a => fetch(a.href).then(r => r.ok ? r.text() : "")).catch(() => "");
  check(`${tag}: llms.txt is linked and served`, llms.startsWith("# NwUi.Contrib.RawHtml"), llms.slice(0, 80));
  await page.evaluate(() => { window.__sameApp = true; });

  // Blog post
  await page.click(`.example-card[href="${basePath}article"]`);
  check(`${tag}: post: opens from its card`, await ready("article.prose h2#why"));
  check(`${tag}: post: title`, await title() === "Blog post example – NwUi.Contrib.RawHtml", await title());
  const post = await html("article.prose");
  check(`${tag}: post: headings, table, code and a data: image kept`, /<h2 id="how">How<\/h2>/.test(post) && post.includes("<table>") &&
    /<img src="data:image\/png;base64,[^"]+" width="32" height="32" alt=/.test(post), post?.slice(0, 200));
  const removed = await page.$$eval("article.prose script, article.prose [onclick], article.prose a[href^='javascript']", els => els.length);
  check(`${tag}: post: script, onclick and javascript: URL removed`, removed === 0 && post.includes("<a>This link</a>"), post);
  await source("ArticleDemo.nwui", "@render(Html.Raw(Samples.BlogPost))");
  await fits("the blog post");
  await page.click('nav.toc a[href="#how"]');
  check(`${tag}: post: an in-page #link stays on the page under <base href>`,
    await at() === basePath + "article#how" && await page.evaluate(() => window.__sameApp === true), await at());

  // Live preview
  await nav("preview");
  check(`${tag}: preview: sanitized`, await ready(".preview h3") && !/onerror|<script|javascript:/.test(await html(".preview")), await html(".preview"));
  await page.fill(".preview-demo textarea", '<p id="typed">typed <i>live</i><img src=x onerror=alert(1)></p>');
  await page.waitForTimeout(200);
  check(`${tag}: preview: follows the text`, await html(".preview") === '<p id="typed">typed <i>live</i><img src="x"></p>', await html(".preview"));
  check(`${tag}: preview: RawHtml.Sanitize shows the same HTML`, await text("pre.output") === '<p id="typed">typed <i>live</i><img src="x"></p>', await text("pre.output"));
  await source("PreviewDemo.nwui", "Html.InnerHtml(() => source.Value)");

  // Comments
  await nav("comments");
  check(`${tag}: comments: three seeded comments`, await ready(".comments .comment-body p") && (await page.$$(".comments article.comment")).length === 3);
  const ada = await html('[data-comment="1"] .comment-body');
  check(`${tag}: comments: links to other sites get rel="nofollow ugc noopener"`, ada?.includes('rel="nofollow ugc noopener"'), ada);
  const grace = await html('[data-comment="2"] .comment-body');
  check(`${tag}: comments: same-site links keep no rel, images load lazily`, !grace?.includes("rel=") && grace?.includes('loading="lazy"'), grace);
  const mallory = await html('[data-comment="3"] .comment-body');
  check(`${tag}: comments: ids, handlers and scripts removed`, mallory === "<p>Nothing to see here</p>", mallory);
  await page.fill(".new-comment textarea", '<p>Posted <b>from the test</b><script>alert(1)</script></p>');
  await page.click(".new-comment button");
  await page.waitForTimeout(200);
  check(`${tag}: comments: posting adds a sanitized comment`, await html('[data-comment="4"] .comment-body') === "<p>Posted <b>from the test</b></p>",
    await html('[data-comment="4"] .comment-body'));
  check(`${tag}: comments: the field is cleared`, await page.inputValue(".new-comment textarea") === "");
  await source("CommentsDemo.nwui", "<CommentCard");
  await source("CommentCard.cs", "RawHtmlPolicy.UserContent");
  await fits("the comments");

  // Policies
  await nav("policies");
  await ready(".policy .rendered");
  const cols = await page.$$eval(".policy .rendered", els => els.map(e => e.innerHTML));
  check(`${tag}: policies: Text keeps formatting only`, cols[0] && !/<a |<img|<abbr|<h4/.test(cols[0]) && cols[0].includes("<strong>Faster</strong>"), cols[0]);
  check(`${tag}: policies: custom keeps abbr and data-tooltip, refuses the remote image`, /<abbr title="Trusted Types" data-tooltip=/.test(cols[1]) &&
    /<img alt="A screenshot">/.test(cols[1]), cols[1]);
  check(`${tag}: policies: UserContent drops ids`, cols[2] && !cols[2].includes("id=") && cols[2].includes('rel="nofollow ugc noopener"'), cols[2]);
  const outputs = await page.$$eval(".policy pre.output", els => els.map(e => e.textContent));
  check(`${tag}: policies: each column shows its sanitized string`, outputs.length === 3 && outputs.every((o, i) => o === cols[i]), outputs.join(" || "));
  await source("PoliciesDemo.cs", ".WithRemoteImages(false)");

  // In-app links
  await nav("links");
  await ready(".cms-menu a");
  const started = await text(".started");
  await page.click('.cms-menu a[href="article"]');
  check(`${tag}: links: a raw link routes without reloading`, await ready("article.prose h2#why") &&
    await page.evaluate(() => window.__sameApp === true) && await at() === basePath + "article", await at());
  await page.goBack();
  check(`${tag}: links: back returns to the same running app`, await ready(".started") && await text(".started") === started,
    `${started} / ${await text(".started")}`);

  // Trusted HTML
  await nav("trusted");
  check(`${tag}: trusted: the SVG is shown`, await ready(".logo > svg"), await html(".logo"));
  check(`${tag}: trusted: sanitized, the SVG is removed`, await html(".sanitized-logo") === "", await html(".sanitized-logo"));
  await source("TrustedDemo.nwui", "Html.RawUnsafe(Samples.LogoSvg)");
  check(`${tag}: one document load for all of the above`, documents === 1, documents);

  check(`${tag}: no console errors`, errors.length === 0, errors.join(" || "));
  // The examples show <img src=x onerror=…> with the handler removed: the image itself is requested and not found.
  check(`${tag}: only the examples' broken images are missing`, notFound.every(p => p === basePath + "x"), notFound.join());

  // A deep link loads the app from 404.html (the browser logs the 404 status of the page itself).
  errors.length = 0;
  await page.goto(origin + basePath + "comments");
  check(`${tag}: a deep link loads the page`, await ready('[data-comment="1"] .comment-body p'));
  check(`${tag}: a deep link: no other console errors`, errors.filter(e => !/404/.test(e)).length === 0, errors.join(" || "));

  // An unknown page: the app's own 404.
  await page.goto(origin + basePath + "no-such-example");
  const notFoundTitle = await ready(".not-found h1") && await page.waitForFunction(() => document.title === "Not found – NwUi.Contrib.RawHtml",
    null, { timeout: 5000 }).then(() => true, () => false);
  check(`${tag}: unknown page: the app shows its 404`, notFoundTitle, `${await title()} | ${await page.evaluate(() => location.href)} | ${(await text("#app"))?.slice(0, 80)}`);

  check(`${tag}: nothing ran (no dialogs)`, dialogs === 0);
  check(`${tag}: nothing outside the site was requested`, external.length === 0, external.join());
  await browser.close();
}
finish();
