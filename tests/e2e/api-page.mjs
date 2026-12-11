// The browser module's API on its own (no app): where HTML goes, replacing, clearing, refusing, and the unsafe forms
// under the page's CSP. The runner (api3.mjs) reads window.__results.
import { definePolicy, setHtml, setHtmlUnsafe, clear, isPrerendering, sanitize, configureLinks } from "./rawhtml.mjs";
// The "clobbered" run: a browser without Trusted Types where content made window.trustedTypes an element.
if (window.__clobberTT) { const t = document.createElement("div"); t.id = "trustedTypes"; document.body.append(t); }
const results = [];
const check = (name, ok, detail = "") => results.push({ name, ok: !!ok, detail: ok ? "" : String(detail) });
const errors = [];
const origError = console.error;
console.error = (...a) => { errors.push(String(a[0])); origError.apply(console, a); };
const p = definePolicy("p b i a", "href class");
const host = () => { const d = document.createElement("div"); document.body.append(d); return d; };
// Without setHTML the fallback sanitizes, which needs nwui-sanitize under Trusted Types: where it can't, sanitized
// content is never shown (checked last), so the placement checks run only where sanitizing works.
const canSanitize = (typeof Element.prototype.setHTML === "function" && typeof globalThis.Sanitizer?.prototype?.get === "function")
  || window.__sanitizeAllowed;
const anchorIn = (d, before = "", after = "") => { d.replaceChildren(); d.append(before, document.createComment(""), after); return d.childNodes[1]; };

if (canSanitize) { // element content: replaced, sanitized, URLs checked
  const d = host();
  setHtml(d, '<p class="c" onclick="x()">one <script>bad()</script><a href="javascript:x">j</a><a href="/ok">o</a></p>', p, false);
  check("element: sanitized", d.innerHTML === '<p class="c">one <a>j</a><a href="/ok">o</a></p>', d.innerHTML);
  setHtml(d, "<b>two</b>", p, false);
  check("element: a second call replaces the content it set", d.innerHTML === "<b>two</b>", d.innerHTML);
}
if (canSanitize) { // ids and names that could shadow NetWasm.UI's globals are removed; others stay
  const withIds = definePolicy("p", "id name class");
  const d = host();
  setHtml(d, '<p id="__nwuiPrerenderHost">a</p><p id="NWUI-x" name="nwuiPrerender">b</p><p id="intro" name="n" class="c">c</p>', withIds, false);
  check("reserved ids and names: removed", d.innerHTML === '<p>a</p><p>b</p><p id="intro" name="n" class="c">c</p>', d.innerHTML);
}
if (canSanitize) { // a policy's link and image settings
  const lp = definePolicy("p a img", "href src alt rel loading", "nofollow ugc noopener", true, false);
  const d = host();
  setHtml(d, `<a href="https://other.example/x" rel="author">o</a><a href="${location.origin}/s">s</a><a href="/r">r</a>` +
    `<img src="http://tracker.test/refused-content.gif" alt="t"><img src="/i.png" alt="i"><img src="data:image/png;base64,AA" alt="d">`, lp, false);
  const frag = host();
  setHtml(anchorIn(frag), '<img src="http://tracker.test/refused-fragment.gif" alt="f">', lp, true);
  check("remote images: refused in fragments too", !frag.querySelector("img").hasAttribute("src"), frag.innerHTML);
  check("sanitize: remote images refused in the string", sanitize('<img src="http://tracker.test/refused-string.gif">', lp) === '<img loading="lazy">',
    sanitize('<img src="http://tracker.test/refused-string.gif">', lp));
  const a = [...d.querySelectorAll("a")].map(x => x.getAttribute("rel"));
  check("links to other sites get the policy's rel", a[0] === "nofollow ugc noopener", a[0]);
  check("same-site links keep their own rel", a[1] === null && a[2] === null, a.join());
  const img = [...d.querySelectorAll("img")];
  check("remote images: refused", !img[0].hasAttribute("src"), img[0].outerHTML);
  check("same-site and data: images: kept", img[1].getAttribute("src") === "/i.png" && img[2].getAttribute("src")?.startsWith("data:"), d.innerHTML);
  check("images: loading=lazy", img.every(i => i.getAttribute("loading") === "lazy"), d.innerHTML);
  const plain = definePolicy("a img", "href src rel loading");
  const e = host();
  setHtml(e, '<a href="https://other.example/x" rel="author">o</a><img src="http://tracker.test/allowed.png">', plain, false);
  check("without settings, links and images are left as they are",
    e.innerHTML === '<a href="https://other.example/x" rel="author">o</a><img src="http://tracker.test/allowed.png">', e.innerHTML);
}
{ // RawHtml.Sanitize: a string, or "" where sanitizing isn't possible
  const s = sanitize('<p class="c" onclick="x()">t<script>bad()</script></p>', definePolicy("p", "class"));
  check(`sanitize: ${canSanitize ? "the sanitized HTML" : "empty"}`, s === (canSanitize ? '<p class="c">t</p>' : ""), s);
}
if (canSanitize) { // in-app links: what is routed and what is left to the browser
  const lp = definePolicy("p a span", "id href target download rel");
  let pops = 0; addEventListener("popstate", () => pops++);
  // Records whether the module routed a click, and keeps the test page from navigating either way.
  let routed = null;
  addEventListener("click", e => { routed = e.defaultPrevented; e.preventDefault(); });
  const start = location.pathname + location.search + location.hash;
  const click = (a, init) => { routed = null; if (init) a.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, ...init })); else a.click(); return routed; };
  const reset = () => history.replaceState(null, "", start);
  const content = host(); const frag = host(); const anchor = anchorIn(frag);
  setHtml(content, `<p><a id="in" href="/next"><span>next</span></a> <a id="out" href="https://other.example/">o</a>
    <a id="blank" href="/b" target="_blank">b</a> <a id="dl" href="/f.zip" download>d</a> <a id="ext" href="/e" rel="external">e</a>
    <a id="hash" href="#sec">h</a> <a id="same" href="${start}">same</a></p>`, lp, false);
  setHtml(anchor, '<a id="frag" href="/frag?q=1#h">f</a> <a id="app" href="/app/x">a</a> <a id="notapp" href="/other">n</a>', lp, true);
  const outside = host(); const plainLink = document.createElement("a"); plainLink.href = "/plain"; plainLink.textContent = "p"; outside.append(plainLink);
  const $ = id => content.querySelector("#" + id) ?? frag.querySelector("#" + id);

  configureLinks(false, "");
  check("links: off until configured", click($("in")) === false && location.pathname === start, location.pathname);
  configureLinks(true, "");
  let before = pops;
  check("links: a same-site link in element content is routed", click(content.querySelector("#in span")) === true && location.pathname === "/next", location.pathname);
  check("links: the router hears it (popstate)", pops === before + 1, pops - before);
  reset();
  check("links: a link in a fragment is routed, with query and hash", click($("frag")) === true && location.pathname + location.search + location.hash === "/frag?q=1#h", location.href);
  reset();
  for (const id of ["out", "blank", "dl", "ext", "hash"]) {
    check(`links: #${id} is left to the browser`, click($(id)) === false && location.pathname + location.search + location.hash === start, location.href);
    reset();
  }
  check("links: ctrl-click is left to the browser", click($("in"), { ctrlKey: true, button: 0 }) === false);
  check("links: shift-click is left to the browser", click($("in"), { shiftKey: true, button: 0 }) === false);
  check("links: a middle-button click is left to the browser", click($("in"), { button: 1 }) === false);
  check("links: links outside raw HTML are left alone", click(plainLink) === false);
  before = pops;
  check("links: a link to the current page doesn't add a history entry", click($("same")) === true && pops === before, pops - before);
  configureLinks(true, "/app");
  check("links: under the base path: routed", click($("app")) === true && location.pathname === "/app/x", location.pathname);
  reset();
  check("links: outside the base path: left to the browser", click($("notapp")) === false && location.pathname === start, location.pathname);
  // In-page anchors under a <base href> stay on the page (the browser would resolve them against the base).
  const b = document.createElement("base"); b.href = "/base/"; document.head.prepend(b);
  const toc = host();
  setHtml(toc, '<a id="toc" href="#part-2">2</a><a id="top" href="#">top</a><a id="rel" href="sub">sub</a><a id="bad" href="#%E0%A4%A">bad</a><p id="part-2">two</p>', lp, false);
  check("links: under <base>, a malformed #%-escape is left to the browser", click(toc.querySelector("#bad")) === false);
  configureLinks(true, "/base");
  before = pops;
  check("links: under <base>, an in-page anchor stays on the page", click(toc.querySelector("#toc")) === true &&
    location.pathname === new URL(start, location.href).pathname && location.hash === "#part-2" && pops === before + 1, location.href);
  check("links: under <base>, # goes to the top of the same page", click(toc.querySelector("#top")) === true &&
    location.pathname === new URL(start, location.href).pathname, location.href);
  check("links: under <base>, relative links resolve against the base", click(toc.querySelector("#rel")) === true && location.pathname === "/base/sub", location.pathname);
  b.remove();
  configureLinks(false, "");
  reset();
}
{ // elements with NetWasm.UI's global names don't make the browser module think it's prerendering
  const a = document.createElement("p"); a.id = "__nwuiPrerenderHost";
  const b = document.createElement("p"); b.id = "nwuiPrerender";
  document.body.append(a, b);
  check("clobbered prerender globals: not prerendering", isPrerendering() === false, String(window.__nwuiPrerenderHost));
  a.remove(); b.remove();
}
{ // an element with its own children is refused, loudly
  const d = host(); d.append("own");
  const before = errors.length;
  setHtml(d, "<b>x</b>", p, false);
  check("element with own children: left as it is", d.innerHTML === "own", d.innerHTML);
  check("element with own children: logs an error", errors.slice(before).some(e => /replaces an element's children/.test(e)));
}
if (canSanitize) { // fragment: before the anchor, replaced on change, removed by clear, neighbours untouched
  const d = host(); const a = anchorIn(d, "L", "R");
  setHtml(a, "<b>1</b><i>2</i>", p, true);
  check("fragment: placed before its anchor", d.innerHTML === "L<b>1</b><i>2</i><!---->R", d.innerHTML);
  setHtml(a, "<p>3</p>", p, true);
  check("fragment: a change replaces its nodes only", d.innerHTML === "L<p>3</p><!---->R", d.innerHTML);
  clear(a);
  check("fragment: clear removes its nodes only", d.innerHTML === "L<!---->R", d.innerHTML);
  clear(a);
  check("fragment: clearing twice is harmless", d.innerHTML === "L<!---->R", d.innerHTML);
}
if (canSanitize) { // two fragments side by side keep their own nodes
  const d = host(); d.append(document.createComment("a"), document.createComment("b"));
  const [a, b] = d.childNodes;
  setHtml(a, "<b>A</b>", p, true); setHtml(b, "<i>B</i>", p, true); setHtml(a, "<b>A2</b>", p, true);
  check("fragments: independent", d.innerHTML === "<b>A2</b><!--a--><i>B</i><!--b-->", d.innerHTML);
}
if (canSanitize) { // a fragment next to other children is fine (it never replaces them)
  const d = host(); const a = anchorIn(d, "keep");
  setHtml(a, "<b>x</b>", p, true);
  check("fragment: next to other children", d.innerHTML === "keep<b>x</b><!---->", d.innerHTML);
}
{ // unsafe forms: allowed only with nwui-raw in trusted-types (the runner sets the CSP)
  const rawAllowed = window.__rawAllowed;
  const d = host();
  const before = errors.length;
  // data-x: a sanitizer would remove it, the unsafe form keeps it.
  setHtmlUnsafe(d, '<p data-x="1">u</p>', false);
  if (rawAllowed) check("unsafe element: as it is", d.innerHTML === '<p data-x="1">u</p>', d.innerHTML);
  else {
    check("unsafe element: blocked, left empty", d.innerHTML === "", d.innerHTML);
    check("unsafe element: logs an error", errors.slice(before).some(e => /unsafe HTML .* was blocked/.test(e)));
  }
  const f = host(); const a = anchorIn(f, "L", "R");
  if (canSanitize) setHtml(a, "<b>safe</b>", p, true);
  setHtmlUnsafe(a, "<i>u</i>", true);
  check(`unsafe fragment: ${rawAllowed ? "replaces the earlier nodes" : "blocked, earlier nodes removed"}`,
    f.innerHTML === (rawAllowed ? "L<i>u</i><!---->R" : "L<!---->R"), f.innerHTML);
  const r = host(); r.append("own");
  setHtmlUnsafe(r, "<b>x</b>", false);
  check("unsafe element with own children: refused", r.innerHTML === "own", r.innerHTML);
}
{ // the fallback's parse needs nwui-sanitize under Trusted Types; without it, nothing is shown (fails closed)
  const d = host();
  const before = errors.length;
  setHtml(d, "<b>x</b>", p, false);
  if (canSanitize) check("sanitized: shown", d.innerHTML === "<b>x</b>", d.innerHTML);
  else {
    check("fallback without nwui-sanitize: left empty", d.innerHTML === "", d.innerHTML);
    check("fallback without nwui-sanitize: logs an error", errors.slice(before).some(e => /sanitizing failed/.test(e)));
  }
}
window.__results = results;
