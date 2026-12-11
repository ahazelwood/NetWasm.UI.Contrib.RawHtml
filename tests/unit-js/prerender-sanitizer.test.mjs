// The build-time sanitizer (rawhtml.prerender.mjs) on the plain nodes NwUi.Browser's prerender hook produces.
// Runs in Node: node --test tests/unit-js
import { test } from "node:test";
import assert from "node:assert/strict";
import { sanitizeNodes, prerender } from "../../src/NetWasm.UI.Contrib.RawHtml/build/rawhtml.prerender.mjs";

const el = (tag, attrs = [], children = [], source = true) => ({ type: "element", tag, attrs, children, source });
const text = (data, source = true) => ({ type: "text", data, source });
const DEFAULT_ELEMENTS = ["p", "a", "img", "b", "div", "ul", "li", "br"];
const DEFAULT_ATTRS = ["href", "src", "alt", "class", "title"];
const run = (nodes, e = DEFAULT_ELEMENTS, a = DEFAULT_ATTRS, o) => sanitizeNodes(nodes, e, a, o);
const tags = nodes => nodes.flatMap(n => n.type === "element" ? [n.tag, ...tags(n.children)] : []);

test("keeps allowed elements, attributes and text", () => {
  const out = run([el("p", [["class", "x"]], [text("hi "), el("b", [], [text("there")])])]);
  assert.deepEqual(out, [el("p", [["class", "x"]], [text("hi "), el("b", [], [text("there")])])]);
});

test("drops elements outside the allowlist with their content", () => {
  const out = run([el("section", [], [el("p", [], [text("inside")])]), text("after")]);
  assert.deepEqual(out, [text("after")]);
});

test("never keeps elements a browser parses specially, even if a policy lists them", () => {
  const never = ["script", "style", "textarea", "title", "noscript", "xmp", "iframe", "noembed", "noframes",
    "plaintext", "template", "svg", "math", "base", "object", "embed"];
  const out = run(never.map(t => el(t, [], [text("x")])), [...never, "p"]);
  assert.deepEqual(out, []);
});

test("never keeps event handler attributes, even if a policy lists them", () => {
  const out = run([el("p", [["onclick", "x()"], ["onmouseover", "y()"], ["class", "c"]])], ["p"], ["onclick", "onmouseover", "class"]);
  assert.deepEqual(out[0].attrs, [["class", "c"]]);
});

test("policy names are case-insensitive", () => {
  const out = run([el("p", [["class", "c"]], [text("t")])], ["P"], ["CLASS"]);
  assert.deepEqual(out[0].attrs, [["class", "c"]]);
});

test("drops attributes outside the allowlist", () => {
  const out = run([el("p", [["style", "color:red"], ["id", "x"], ["data-x", "1"], ["title", "t"]])]);
  assert.deepEqual(out[0].attrs, [["title", "t"]]);
});

test("drops comments", () => {
  assert.deepEqual(run([{ type: "comment", data: "x" }, text("t")]), [text("t")]);
});

test("void elements have no children", () => {
  const out = run([el("br", [], [text("never")]), el("img", [["src", "a.png"]], [el("b")])]);
  assert.deepEqual(out.map(n => n.children), [[], []]);
});

test("text keeps its source flag (the hook escapes it)", () => {
  assert.deepEqual(run([text("<b>&amp;", true), text("<i>", false)]), [text("<b>&amp;", true), text("<i>", false)]);
});

const kept = (tag, name, value, source = true) => run([el(tag, [[name, value]], [], source)])[0].attrs.length === 1;

test("safe URLs are kept", () => {
  for (const v of ["https://example.com/a?b#c", "http://x", "mailto:a@b.c", "/relative", "page.html", "#top", "?q=1", ""])
    assert.ok(kept("a", "href", v), v);
  for (const v of ["data:image/png;base64,AA", "data:image/gif;base64,AA", "data:image/jpeg;base64,AA",
    "data:image/jpg;base64,AA", "data:image/webp;base64,AA", "data:image/avif;base64,AA"])
    assert.ok(kept("img", "src", v), v);
});

test("unsafe URLs are dropped, however they are spelled", () => {
  const bad = ["javascript:alert(1)", "JaVaScRiPt:alert(1)", " javascript:alert(1)", "\tjavascript:alert(1)",
    "java\tscript:alert(1)", "java\nscript:alert(1)", "java\rscript:alert(1)", "\u0001javascript:alert(1)",
    "javascript:alert(1)\u0000", "vbscript:x", "data:text/html,<script>alert(1)</script>", "file:///etc/passwd",
    "&#106;avascript:alert(1)", "&#x6A;avascript:alert(1)", "&#X6a;avascript:alert(1)", "&#106avascript:alert(1)",
    "javascript&colon;alert(1)", "jav&Tab;ascript:alert(1)", "&#0000106;avascript:alert(1)", "/a:b"];
  for (const v of bad) assert.ok(!kept("a", "href", v), JSON.stringify(v));
  assert.ok(!kept("img", "src", "javascript:alert(1)"));
});

test("data:image URLs only on img src", () => {
  assert.ok(!kept("a", "href", "data:image/png;base64,AA"));
  assert.ok(!kept("img", "src", "data:image/svg+xml;base64,AA"), "svg can carry script");
});

test("character references are decoded only in source attributes", () => {
  // A value set as text (source false) is used as it is: "&#104;ttps://x" has a colon and no safe scheme.
  assert.ok(!kept("a", "href", "&#104;ttps://x", false));
  assert.ok(kept("a", "href", "&#104;ttps://x", true));
  assert.ok(kept("a", "href", "&amp;x=1", true), "&amp; decodes to &, then a relative URL");
});

test("links with query strings keep their href", () => {
  // Markdown output writes & in a URL as &amp;; a raw & followed by a name without ";" isn't a reference at all.
  for (const v of ["?a=1&amp;b=2", "https://x.test/?a=1&amp;b=2&amp;c=3", "?a=1&b=2", "/s?q=x&lang=en"])
    assert.ok(kept("a", "href", v), v);
});

test("a scheme built from references is still dropped", () => {
  for (const v of ["javascript&#58;alert(1)", "javascript&#x3a;alert(1)", "javascript&#x3A;alert(1)", "j&#97;vascript:x"])
    assert.ok(!kept("a", "href", v), v);
});

test("named references only resolve to the ones listed, never to Object properties", () => {
  for (const v of ["&constructor;x", "&toString;x", "&hasOwnProperty;x", "&frac12;x"])
    assert.ok(!kept("a", "href", v), v);
});

test("references to invalid code points don't bypass the check", () => {
  for (const v of ["&#0;javascript:x", "&#xD800;javascript:x", "&#x110000;javascript:x"])
    assert.ok(!kept("a", "href", v), v);
});

test("unknown named references fail closed", () => {
  assert.ok(!kept("a", "href", "&unknown;/x"));
  assert.ok(kept("a", "href", "&lt;&gt;&quot;&apos;&nbsp;x"), "known names decode to plain characters");
});

test("ids and names that could shadow NetWasm.UI's globals are removed", () => {
  const ids = ["__nwuiPrerenderHost", "nwuiPrerender", "__nwuiDev", "NWUI-x", "&#95;&#95;nwuiDev", "&unknown;x"];
  for (const v of ids) {
    assert.deepEqual(run([el("p", [["id", v]])], ["p"], ["id"])[0].attrs, [], v);
    assert.deepEqual(run([el("p", [["name", v]])], ["p"], ["name"])[0].attrs, [], v);
  }
  assert.deepEqual(run([el("p", [["id", "intro"], ["name", "n"]])], ["p"], ["id", "name"])[0].attrs, [["id", "intro"], ["name", "n"]]);
  assert.deepEqual(run([el("p", [["id", "my-nwui"]])], ["p"], ["id"])[0].attrs, [["id", "my-nwui"]], "only a leading nwui");
});

test("links to other sites get the policy's rel; others don't", () => {
  const o = { linkRel: "nofollow ugc noopener" };
  const rel = href => run([el("a", [["href", href], ["rel", "author"]])], ["a"], ["href", "rel"], o)[0].attrs;
  assert.deepEqual(rel("https://other.example/x"), [["href", "https://other.example/x"], ["rel", "nofollow ugc noopener"]]);
  assert.deepEqual(rel("//other.example/x"), [["href", "//other.example/x"], ["rel", "nofollow ugc noopener"]]);
  assert.deepEqual(rel("/local"), [["href", "/local"]], "an existing rel is dropped when the policy sets one");
  assert.deepEqual(run([el("a", [["href", "/x"], ["rel", "author"]])], ["a"], ["href", "rel"])[0].attrs,
    [["href", "/x"], ["rel", "author"]], "without linkRel, rel is a normal attribute");
});

test("lazy images get loading=lazy", () => {
  const out = run([el("img", [["src", "a.png"], ["loading", "eager"]])], ["img"], ["src", "loading"], { lazy: true });
  assert.deepEqual(out[0].attrs, [["src", "a.png"], ["loading", "lazy"]]);
});

test("remote images can be refused; same-site and data: images stay", () => {
  const src = v => run([el("img", [["src", v], ["alt", "a"]])], ["img"], ["src", "alt"], { remote: false })[0].attrs;
  assert.deepEqual(src("https://tracker.example/p.gif"), [["alt", "a"]]);
  assert.deepEqual(src("//tracker.example/p.gif"), [["alt", "a"]]);
  assert.deepEqual(src(" https://tracker.example/p.gif"), [["alt", "a"]]);
  assert.deepEqual(src("/img/a.png"), [["src", "/img/a.png"], ["alt", "a"]]);
  assert.deepEqual(src("data:image/png;base64,AA"), [["src", "data:image/png;base64,AA"], ["alt", "a"]]);
});

test("options reach nested elements", () => {
  const out = run([el("p", [], [el("a", [["href", "https://x.example"]], [el("img", [["src", "https://x.example/i.png"]])])])],
    ["p", "a", "img"], ["href", "src"], { linkRel: "nofollow", lazy: true, remote: false });
  assert.deepEqual(out[0].children[0].attrs, [["href", "https://x.example"], ["rel", "nofollow"]]);
  assert.deepEqual(out[0].children[0].children[0].attrs, [["loading", "lazy"]]);
});

test("prerender parses with the hook and inserts the sanitized nodes", () => {
  const calls = [];
  const hook = { parse: html => { calls.push(["parse", html]); return [el("p", [["onclick", "x"]], [text("t")]), el("script", [], [text("bad")])]; },
    insert: (id, nodes, opts) => calls.push(["insert", id, nodes, opts]) };
  prerender(hook, 7, "<p onclick=x>t</p><script>bad</script>", ["p", "script"], ["onclick"], true);
  assert.deepEqual(calls, [["parse", "<p onclick=x>t</p><script>bad</script>"], ["insert", 7, [el("p", [], [text("t")])], { before: true }]]);
  assert.deepEqual(tags(calls[1][2]), ["p"]);
});
