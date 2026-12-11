// The browser module's API on its own (no app): where HTML goes, replacing, clearing, refusing, and the unsafe forms
// under the page's CSP. The runner (api3.mjs) reads window.__results.
import { definePolicy, setHtml, setHtmlUnsafe, clear, isPrerendering } from "./rawhtml.mjs";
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
