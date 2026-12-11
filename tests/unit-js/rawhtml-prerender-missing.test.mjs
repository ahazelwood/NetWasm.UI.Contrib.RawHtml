// rawhtml.mjs while prerendering, when the build-time sanitizer can't be loaded: sanitized HTML is not written
// (fails closed) and an error is logged; unsafe HTML, which needs no sanitizer, still follows the build's setting.
import { test } from "node:test";
import assert from "node:assert/strict";

const inserted = [], errors = [];
const origError = console.error;
console.error = (...a) => errors.push(String(a[0]));
globalThis.nwuiPrerender = { version: 1,
  options: { "nwui.contrib.rawhtml.sanitizer": "/no/such/dir/rawhtml.prerender.mjs", "nwui.contrib.rawhtml.unsafe": "true" },
  parse: () => [{ type: "element", tag: "b", attrs: [], children: [], source: true }],
  insert: (id, nodes, opts) => inserted.push({ id, nodes, opts }) };

const m = await import("../../src/NetWasm.UI.Contrib.RawHtml/build/rawhtml.mjs");
const policy = m.definePolicy("b", "");
await new Promise(r => setTimeout(r, 100));
console.error = origError;

test("the failure is logged", () => {
  assert.ok(errors.some(e => /build-time sanitizer failed to load/.test(e)), errors.join(" | "));
});

test("sanitized HTML is not prerendered", async () => {
  m.prerenderHtml(1, "<b>x</b>", policy, false, false);
  await new Promise(r => setTimeout(r, 20));
  assert.deepEqual(inserted, []);
});

test("unsafe HTML still follows the build's setting", () => {
  m.prerenderHtml(2, "<b>x</b>", policy, false, true);
  assert.equal(inserted.length, 1);
});

test("a hook older than version 1 is ignored", async () => {
  globalThis.nwuiPrerender.version = 0;
  inserted.length = 0;
  m.prerenderHtml(3, "<b>x</b>", policy, false, true);
  assert.deepEqual(inserted, []);
  assert.equal(m.isPrerendering(), false);
});
