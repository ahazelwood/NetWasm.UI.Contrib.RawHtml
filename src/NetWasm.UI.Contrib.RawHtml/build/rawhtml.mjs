// NetWasm.UI.Contrib.RawHtml, the "nwui.contrib.rawhtml" module: sanitized HTML into a node the renderer created. The browser's
// Element.setHTML() where it exists; where it doesn't (Safari today), this module's own allowlist sanitizer. Both get the
// same allowlist, and one URL rule runs after either. No third-party code.
//
// Two targets: an element (its children are replaced), or a fragment's anchor (a comment): the HTML's nodes go just
// before it, and are tracked so they can be replaced or removed, because the renderer doesn't know about them.
//
// Nothing here touches DOM globals at load: prerendering evaluates this module in Node, which has none.

const policies = [null];
const HTML_NS = "http://www.w3.org/1999/xhtml";
const SAFE_URL = /^(?:https?:|mailto:|[^:]*$)/i, IMAGE_DATA = /^data:image\/(?:png|gif|jpe?g|webp|avif);/i;
let native, parsePolicy, unsafePolicy;
const placed = new WeakMap();    // anchor -> the nodes a fragment put before it
const owned = new WeakSet();     // elements whose children this module set

// DOM clobbering: an element with id="x" (or name="x") makes window.x that element, for any x the window doesn't
// already have. Ids and names starting with "nwui" are removed from sanitized HTML, so it can never shadow
// NetWasm.UI's own globals (__nwuiPrerenderHost, nwuiPrerender, __nwuiDev); and the optional globals read here are
// checked for what they must be, not just for being there.
const RESERVED_NAME = /^_*nwui/i;
const isDom = v => typeof globalThis.Node === "function" &&
  (v instanceof globalThis.Node || (typeof globalThis.HTMLCollection === "function" && v instanceof globalThis.HTMLCollection));
const trustedTypesApi = () => { const t = globalThis.trustedTypes; return typeof t?.createPolicy === "function" ? t : null; };

const hasNative = () => native ??= typeof globalThis.Element?.prototype.setHTML === "function" &&
  typeof globalThis.Sanitizer?.prototype?.get === "function";

// Never allowed, whatever a policy lists: elements a browser parses specially (their content isn't markup, or
// is in another namespace), and ones that load or navigate. Prerendering relies on this (prerender.mjs).
const NEVER = new Set(["script", "style", "textarea", "title", "noscript", "xmp", "iframe", "noembed", "noframes",
  "plaintext", "template", "svg", "math", "base", "object", "embed"]);

export function definePolicy(elements, attributes) {
  const p = { elements: elements.split(" ").filter(e => !NEVER.has(e.toLowerCase())), attributes: attributes.split(" ") };
  p.native = { elements: p.elements, attributes: p.attributes, comments: false, dataAttributes: false };
  p.elementSet = new Set(p.elements);
  p.attributeSet = new Set(p.attributes.filter(a => !a.startsWith("on")));
  return policies.push(p) - 1;
}

function reservedNames(root) {
  for (const el of root.querySelectorAll("[id],[name]")) {
    for (const name of ["id", "name"]) if (RESERVED_NAME.test(el.getAttribute(name) ?? "")) el.removeAttribute(name);
  }
}

function urls(root) {
  for (const el of root.querySelectorAll("[href],[src]")) {
    for (const name of ["href", "src"]) {
      const v = el.getAttribute(name)?.trim();
      if (v != null && !SAFE_URL.test(v) && !(name === "src" && el.localName === "img" && IMAGE_DATA.test(v))) el.removeAttribute(name);
    }
  }
}

// ---- The fallback sanitizer (browsers without Element.setHTML) ----
//
// 1. Parse into an inert document (DOMParser: no scripts run, nothing loads). Under Trusted Types the parse needs a
//    TrustedHTML, from the module's own "nwui-sanitize" policy; its output is never inserted anywhere.
// 2. Rebuild only what the allowlist keeps, as new nodes of this document: HTML elements by name, allowed attributes
//    by name, text as text. Anything else (other elements and their content, SVG and MathML, comments) is dropped,
//    as setHTML drops it.
// The result is never serialized and parsed again, so a parser quirk can't turn it into something else.
function parseInert(html) {
  parsePolicy ??= trustedTypesApi()?.createPolicy("nwui-sanitize", { createHTML: s => s }) ?? { createHTML: s => s };
  return new DOMParser().parseFromString(parsePolicy.createHTML(html), "text/html").body;
}

function rebuild(from, to, p) {
  for (const n of from.childNodes) {
    if (n.nodeType === 3) { to.append(n.data); continue; }
    if (n.nodeType !== 1 || n.namespaceURI !== HTML_NS || !p.elementSet.has(n.localName)) continue;
    const el = document.createElement(n.localName);
    for (const a of n.attributes) {
      if (a.namespaceURI === null && p.attributeSet.has(a.name)) el.setAttribute(a.name, a.value);
    }
    rebuild(n, el, p);
    to.append(el);
  }
}

function sanitizeInto(box, html, p) {
  if (hasNative()) box.setHTML(html, { sanitizer: p.native });   // needs no Trusted Types policy
  else rebuild(parseInert(html), box, p);
  urls(box);
  reservedNames(box);
}

/** For tests: the fallback's output for `html` with policy `policy`, as HTML text. */
export function sanitizeWithFallback(html, policy) {
  const box = document.createElement("div");
  rebuild(parseInert(html), box, policies[policy]);
  urls(box);
  reservedNames(box);
  return box.innerHTML;
}

// ---- Placing the result ----

// Puts the children of `from` (a detached element holding the result) into the target.
function place(target, from, fragment) {
  if (!fragment) { target.replaceChildren(...from.childNodes); owned.add(target); return; }
  clear(target);
  const nodes = [...from.childNodes];
  target.before(...nodes);
  placed.set(target, nodes);
}

/** Removes the nodes a fragment placed before its anchor (when its scope is cleaned up). */
export function clear(anchor) {
  for (const n of placed.get(anchor) ?? []) n.remove();
  placed.delete(anchor);
}

// An element that already has children the renderer made would lose them: refuse, loudly.
function refused(target, fragment) {
  if (fragment || owned.has(target) || !target.firstChild) return false;
  console.error("NetWasm.UI.Contrib.RawHtml: Html.InnerHtml replaces an element's children, but this element has its own. Use an empty element, or Html.Raw.", target);
  return true;
}

export function setHtml(target, html, policy, fragment) {
  if (refused(target, fragment)) return;
  const box = document.createElement("div");
  try {
    sanitizeInto(box, html, policies[policy]);
  } catch (e) {
    // Only the fallback's parse can throw (the CSP forbids "nwui-sanitize"): show nothing rather than stop the app.
    console.error("NetWasm.UI.Contrib.RawHtml: sanitizing failed. Under Trusted Types, add nwui-sanitize to the trusted-types directive.", e);
  }
  place(target, box, fragment);
}

// Fails closed: if the CSP forbids "nwui-raw", the target stays empty and the app keeps running.
export function setHtmlUnsafe(target, html, fragment) {
  if (refused(target, fragment)) return;
  try {
    unsafePolicy ??= trustedTypesApi()?.createPolicy("nwui-raw", { createHTML: s => s }) ?? { createHTML: s => s };
    const box = document.createElement("div");
    box.setHTMLUnsafe(unsafePolicy.createHTML(html));
    place(target, box, fragment);
  } catch (e) {
    if (fragment) clear(target); else target.replaceChildren();
    console.error("NetWasm.UI.Contrib.RawHtml: unsafe HTML (Html.InnerHtmlUnsafe, Html.RawUnsafe) was blocked. Add nwui-raw to the trusted-types directive to allow it.", e);
  }
}

// ---- While prerendering (NwUi.Browser's generic hook, globalThis.nwuiPrerender) ----
//
// The hook gives a parser and a way to put nodes into the page; the package decides what goes in. The build-time
// sanitizer lives in a separate module, rawhtml.prerender.mjs, next to the package's build targets: the targets
// pass its path as the nwui.contrib.rawhtml.sanitizer option, and it's imported here only while prerendering, so apps
// never download it. Unsafe HTML goes in as parsed, and only if the build allows it (NetWasmUIContribRawHtmlPrerenderUnsafe,
// passed as nwui.contrib.rawhtml.unsafe). The hook keeps the page well-formed either way. Without the hook (an older
// NwUi.Browser, or in the browser) nothing is written and the content appears when the app starts; without the
// sanitizer module, sanitized content isn't prerendered either (fails closed).

// Elements with these ids (DOM clobbering) are not a hook or a prerender host.
const hook = () => { const h = globalThis.nwuiPrerender; return !isDom(h) && h?.version >= 1 ? h : null; };

export function isPrerendering() {
  const host = globalThis.__nwuiPrerenderHost;
  return hook() !== null || (host !== undefined && host !== null && !isDom(host));
}

// A local path (Windows or POSIX) as a file: URL, without node:url, which a browser bundle can't import.
const fileUrl = p => "file://" + (p.startsWith("/") ? "" : "/") +
  encodeURI(p.replaceAll("\\", "/")).replace(/#/g, "%23").replace(/\?/g, "%3F");

// Started when this module loads (the app opens before it renders), so it's ready by the time content mounts.
let sanitizer = null;
{
  const path = hook()?.options["nwui.contrib.rawhtml.sanitizer"];
  if (path) {
    const specifier = fileUrl(path);
    sanitizer = import(/* @vite-ignore */ /* webpackIgnore: true */ specifier).then(
      m => (sanitizer = m),
      e => { sanitizer = null; console.error("NetWasm.UI.Contrib.RawHtml: the build-time sanitizer failed to load; sanitized HTML isn't prerendered.", e); });
  }
}

export function prerenderHtml(id, html, policy, fragment, unsafe) {
  const h = hook();
  if (!h) return;
  if (unsafe) {
    if (h.options["nwui.contrib.rawhtml.unsafe"] === "true") h.insert(id, h.parse(html), { before: fragment });
    return;
  }
  const p = policies[policy];
  const run = m => m.prerender(h, id, html, p.elements, p.attributes, fragment);
  if (sanitizer && typeof sanitizer.then === "function") sanitizer.then(m => m && run(m));
  else if (sanitizer) run(sanitizer);
}
