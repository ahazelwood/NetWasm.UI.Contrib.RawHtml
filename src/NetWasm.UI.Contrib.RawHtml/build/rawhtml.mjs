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
const placedNodes = new WeakSet(); // every node a fragment put in the page (for in-app links)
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

// externalLinkRel, lazyImages, remoteImages: how links and images are adjusted after sanitizing (RawHtmlPolicy).
export function definePolicy(elements, attributes, externalLinkRel = "", lazyImages = false, remoteImages = true) {
  const p = { elements: elements.split(" ").filter(e => !NEVER.has(e.toLowerCase())), attributes: attributes.split(" "),
    options: { linkRel: externalLinkRel, lazy: lazyImages, remote: remoteImages } };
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

// Another site: an http(s) URL whose origin isn't this page's.
const otherSite = value => {
  try { const u = new URL(value, document.baseURI); return /^https?:$/.test(u.protocol) && u.origin !== location.origin; }
  catch { return false; }
};

// The policy's link and image settings, after the allowlist and the URL rule.
function adjust(root, o) {
  if (o.linkRel) for (const a of root.querySelectorAll("a[href]")) if (otherSite(a.getAttribute("href"))) a.setAttribute("rel", o.linkRel);
  for (const img of root.querySelectorAll("img")) {
    if (!o.remote && img.hasAttribute("src") && otherSite(img.getAttribute("src"))) img.removeAttribute("src");
    if (o.lazy) img.setAttribute("loading", "lazy");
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
    const el = to.ownerDocument.createElement(n.localName);
    for (const a of n.attributes) {
      if (a.namespaceURI === null && p.attributeSet.has(a.name)) el.setAttribute(a.name, a.value);
    }
    rebuild(n, el, p);
    to.append(el);
  }
}

// Sanitizing happens in an element of an inert document (no browsing context): nothing in it loads or runs, so an
// image the policy refuses is never requested, and settings like loading="lazy" are in place before the content
// reaches the page. The kept nodes are moved into the page afterwards.
let inertDoc;
const scratch = () => (inertDoc ??= document.implementation.createHTMLDocument("")).createElement("div");

function sanitizeInto(box, html, p) {
  if (hasNative()) box.setHTML(html, { sanitizer: p.native });   // needs no Trusted Types policy
  else rebuild(parseInert(html), box, p);
  urls(box);
  reservedNames(box);
  adjust(box, p.options);
}

/** For tests: the fallback's output for `html` with policy `policy`, as HTML text. */
export function sanitizeWithFallback(html, policy) {
  const box = scratch();
  rebuild(parseInert(html), box, policies[policy]);
  urls(box);
  reservedNames(box);
  adjust(box, policies[policy].options);
  return box.innerHTML;
}

/** RawHtml.Sanitize: the sanitized HTML as a string ("" if sanitizing isn't possible, as content would stay empty). */
export function sanitize(html, policy) {
  const box = scratch();
  try {
    sanitizeInto(box, html, policies[policy]);
  } catch (e) {
    console.error("NetWasm.UI.Contrib.RawHtml: sanitizing failed. Under Trusted Types, add nwui-sanitize to the trusted-types directive.", e);
    return "";
  }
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
  for (const n of nodes) placedNodes.add(n);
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
  const box = scratch();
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

// ---- In-app links ----
//
// Links inside raw HTML are plain <a href> elements, which the router doesn't see: a click would load the page again.
// When the app has a router (C# reports it with its base path when raw HTML mounts, RawHtml.InAppLinks), a plain
// click on a same-site link under the base path inside content this module placed is routed instead, as
// NetWasm.UI's Link does: pushState, scroll to the top unless there's a #fragment, then the popstate notification
// its browser history listens for. Modified and middle clicks, target and download links, rel="external", other
// sites, other apps on the same site and in-page #anchors are left to the browser, except that under a <base href>
// an in-page #anchor stays on the current page (the browser would resolve it against the base).

const links = { enabled: false, basePath: "", installed: false };

export function configureLinks(enabled, basePath) {
  links.enabled = enabled;
  links.basePath = basePath;
  if (enabled && !links.installed) { document.addEventListener("click", onLinkClick); links.installed = true; }
}

const inRawHtml = node => { for (let n = node; n; n = n.parentNode) if (owned.has(n) || placedNodes.has(n)) return true; return false; };

function onLinkClick(e) {
  if (!links.enabled || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const a = typeof e.target?.closest === "function" ? e.target.closest("a[href]") : null;
  if (!a || !inRawHtml(a)) return;
  const target = a.getAttribute("target");
  if ((target && target !== "_self") || a.hasAttribute("download") || /(^|\s)external(\s|$)/i.test(a.getAttribute("rel") ?? "")) return;
  const href = a.getAttribute("href");
  let url;
  try { url = new URL(href, document.baseURI); } catch { return; }
  if (url.origin !== location.origin) return;
  if (href.startsWith("#")) {
    // An in-page anchor, as markdown tables of contents write them. Under a <base href> the browser would resolve it
    // against the base and leave the page; keep it on this page instead.
    if (url.pathname === location.pathname && url.search === location.search) return;   // the browser gets it right
    let id;
    try { id = decodeURIComponent(href.slice(1)); } catch { return; }   // a malformed %-escape: leave it to the browser
    e.preventDefault();
    history.pushState(null, "", location.pathname + location.search + href);
    const el = id ? document.getElementById(id) : null;
    if (el && typeof el.scrollIntoView === "function") el.scrollIntoView(); else if (!id) window.scrollTo(0, 0);
    dispatchEvent(new PopStateEvent("popstate", { state: null }));
    return;
  }
  const base = links.basePath;
  if (base && url.pathname !== base && !url.pathname.startsWith(base + "/")) return;
  if (url.hash && url.pathname === location.pathname && url.search === location.search) return;
  e.preventDefault();
  const path = url.pathname + url.search + url.hash;
  if (path === location.pathname + location.search + location.hash) return;
  history.pushState(null, "", path);
  if (!url.hash) window.scrollTo(0, 0);
  dispatchEvent(new PopStateEvent("popstate", { state: null }));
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
  const run = m => m.prerender(h, id, html, p.elements, p.attributes, fragment, p.options);
  if (sanitizer && typeof sanitizer.then === "function") sanitizer.then(m => m && run(m));
  else if (sanitizer) run(sanitizer);
}
