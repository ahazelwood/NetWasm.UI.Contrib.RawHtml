// rawhtml.mjs while pages prerender: it talks to NwUi.Browser's prerender hook (globalThis.nwuiPrerender), loads the
// build-time sanitizer from the path its build targets pass, and touches no DOM globals. Runs in Node.
import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";

const sanitizerPath = fileURLToPath(new URL("../../src/NetWasm.UI.Contrib.RawHtml/build/rawhtml.prerender.mjs", import.meta.url));
const inserted = [];
const el = (tag, attrs, children = []) => ({ type: "element", tag, attrs, children, source: true });
// A tiny stand-in for the hook's parser: each test passes HTML whose nodes it knows.
const parsed = {
  "<p onclick=x class=c>hi</p><script>bad()</script>": [el("p", [["onclick", "x"], ["class", "c"]], [{ type: "text", data: "hi", source: true }]),
    el("script", [], [{ type: "text", data: "bad()", source: true }])],
  "<i>trusted</i>": [el("i", [], [{ type: "text", data: "trusted", source: true }])],
};
const options = { "nwui.contrib.rawhtml.sanitizer": sanitizerPath, "nwui.contrib.rawhtml.unsafe": "true" };
globalThis.nwuiPrerender = { version: 1, options, parse: html => parsed[html], insert: (id, nodes, opts) => inserted.push({ id, nodes, opts }) };

const m = await import("../../src/NetWasm.UI.Contrib.RawHtml/build/rawhtml.mjs");
const policy = m.definePolicy("p b", "class onclick");
const settle = () => new Promise(r => setTimeout(r, 50));   // the sanitizer module loads asynchronously

test("loading the module in Node touches no DOM globals", () => {
  assert.equal(typeof document, "undefined");
  assert.equal(m.isPrerendering(), true);
});

test("sanitized HTML is sanitized by the build-time sanitizer and inserted", async () => {
  inserted.length = 0;
  m.prerenderHtml(3, "<p onclick=x class=c>hi</p><script>bad()</script>", policy, false, false);
  await settle();
  assert.deepEqual(inserted, [{ id: 3, opts: { before: false },
    nodes: [el("p", [["class", "c"]], [{ type: "text", data: "hi", source: true }])] }]);
});

test("a fragment goes before its anchor", async () => {
  inserted.length = 0;
  m.prerenderHtml(4, "<p onclick=x class=c>hi</p><script>bad()</script>", policy, true, false);
  await settle();
  assert.deepEqual(inserted.map(i => i.opts), [{ before: true }]);
});

test("unsafe HTML is inserted as parsed when the build allows it", () => {
  inserted.length = 0;
  m.prerenderHtml(5, "<i>trusted</i>", policy, false, true);
  assert.deepEqual(inserted, [{ id: 5, opts: { before: false }, nodes: parsed["<i>trusted</i>"] }]);
});

test("unsafe HTML is left out when the build forbids it", () => {
  inserted.length = 0;
  options["nwui.contrib.rawhtml.unsafe"] = "false";
  m.prerenderHtml(6, "<i>trusted</i>", policy, false, true);
  options["nwui.contrib.rawhtml.unsafe"] = "true";
  assert.deepEqual(inserted, []);
});

test("policies never keep elements a browser parses specially", () => {
  const p = m.definePolicy("p script SVG style", "class");
  inserted.length = 0;
  m.prerenderHtml(7, "<p onclick=x class=c>hi</p><script>bad()</script>", p, false, false);
  return settle().then(() => assert.deepEqual(inserted[0].nodes.map(n => n.tag), ["p"]));
});

test("a hook that isn't an object with a version is ignored", () => {
  const hook = globalThis.nwuiPrerender;
  globalThis.nwuiPrerender = { options: {} };
  assert.equal(m.isPrerendering(), false);
  globalThis.nwuiPrerender = hook;
});

test("the policy's link and image settings reach the build-time sanitizer", async () => {
  parsed["<a href=https://o.example>o</a>"] = [el("a", [["href", "https://o.example"]], [{ type: "text", data: "o", source: true }])];
  const p = m.definePolicy("a", "href", "nofollow ugc", true, false);
  inserted.length = 0;
  m.prerenderHtml(9, "<a href=https://o.example>o</a>", p, false, false);
  await settle();
  assert.deepEqual(inserted[0].nodes[0].attrs, [["href", "https://o.example"], ["rel", "nofollow ugc"]]);
});

test("without the hook nothing is written", () => {
  const hook = globalThis.nwuiPrerender;
  delete globalThis.nwuiPrerender;
  inserted.length = 0;
  m.prerenderHtml(8, "<i>trusted</i>", policy, false, true);
  assert.equal(m.isPrerendering(), false);
  globalThis.nwuiPrerender = hook;
  assert.deepEqual(inserted, []);
});
