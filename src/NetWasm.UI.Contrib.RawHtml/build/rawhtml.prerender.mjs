// NetWasm.UI.Contrib.RawHtml's build-time sanitizer: used only while pages prerender (rawhtml.mjs imports it by path, from the
// nwui.contrib.rawhtml.sanitizer option its build targets set). Never bundled into apps, never downloaded by browsers.
//
// It sanitizes the plain nodes NwUi.Browser's prerender hook parses, with the same allowlist as the browser paths:
// allowed HTML elements by name, allowed attributes by name (never on*), text. Safety rests on the output, not on
// parsing like a browser: elements a browser parses specially are never allowed (NEVER), so the hook escapes all
// text; href and src are checked after decoding character references, and dropped if they hold a named reference
// this module doesn't know (a browser might decode it to ":" or a tab). Where the hook's parser differs from a browser (implied end tags, tables), the structure may differ a
// little; the app replaces the content when it starts, sanitizing again in the browser.

const NEVER = new Set(["script", "style", "textarea", "title", "noscript", "xmp", "iframe", "noembed", "noframes",
  "plaintext", "template", "svg", "math", "base", "object", "embed"]);
const VOID = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"]);
const SAFE_URL = /^(?:https?:|mailto:|[^:]*$)/i, IMAGE_DATA = /^data:image\/(?:png|gif|jpe?g|webp|avif);/i;
const RESERVED_NAME = /^_*nwui/i;   // ids and names that could shadow NetWasm.UI's globals (see rawhtml.mjs)
const NAMED = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };

// Decodes character references as a browser does in an attribute value (one pass), or returns null if the value has a
// named reference not in NAMED: it fails closed. Named references without ";" that browsers still decode (&amp, &lt,
// ... the legacy Latin-1 ones) never produce ASCII letters, ":" or whitespace, so they can't form a scheme.
function decodeEntities(s) {
  let unknown = false;
  const out = s.replace(/&(?:#(\d+);?|#[xX]([0-9a-fA-F]+);?|([a-zA-Z][a-zA-Z0-9]*);)/g, (m, dec, hex, name) => {
    if (name) {
      if (Object.hasOwn(NAMED, name)) return NAMED[name];
      unknown = true;
      return m;
    }
    const cp = dec !== undefined ? Number(dec) : parseInt(hex, 16);
    return cp > 0 && cp <= 0x10ffff && !(cp >= 0xd800 && cp <= 0xdfff) ? String.fromCodePoint(cp) : "�";
  });
  return unknown ? null : out;
}

function safeUrlValue(name, tag, value) {
  if (value === null) return false;   // a reference decodeEntities didn't know
  // The URL parser ignores leading and trailing C0 controls and spaces, and tabs and newlines anywhere.
  const v = value.replace(/^[\u0000- ]+|[\u0000- ]+$/g, "").replace(/[\t\n\r]/g, "");
  return SAFE_URL.test(v) || (name === "src" && tag === "img" && IMAGE_DATA.test(v));
}

// An absolute http(s) or protocol-relative URL. At build time the site's origin isn't known, so every absolute URL
// counts as another site; in the browser the app compares origins when it replaces the content.
const absolute = v => /^(?:https?:)?\/\//i.test(v.replace(/^[\u0000- ]+/, ""));

/** Plain nodes (the hook's shape) -> only what the allowlist keeps; `options` are the policy's link and image settings. */
export function sanitizeNodes(nodes, elements, attributes, options = {}) {
  const E = elements instanceof Set ? elements : new Set(elements.map(e => e.toLowerCase()).filter(e => !NEVER.has(e)));
  const A = attributes instanceof Set ? attributes : new Set(attributes.map(a => a.toLowerCase()).filter(a => !a.startsWith("on")));
  const out = [];
  for (const n of nodes) {
    if (n.type === "text") { out.push({ type: "text", data: n.data, source: n.source }); continue; }
    if (n.type !== "element" || !E.has(n.tag)) continue;
    const attrs = [];
    for (const [name, value] of n.attrs) {
      if (!A.has(name)) continue;
      const plain = n.source ? decodeEntities(value) : value;
      if ((name === "href" || name === "src") && !safeUrlValue(name, n.tag, plain)) continue;
      if ((name === "id" || name === "name") && (plain === null || RESERVED_NAME.test(plain))) continue;
      if (name === "src" && n.tag === "img" && options.remote === false && absolute(plain)) continue;
      if (name === "rel" && options.linkRel && n.tag === "a") continue;   // replaced below for other sites
      if (name === "loading" && options.lazy && n.tag === "img") continue;
      attrs.push([name, value]);
    }
    if (n.tag === "a" && options.linkRel) {
      const href = attrs.find(([name]) => name === "href");
      if (href && absolute(n.source ? decodeEntities(href[1]) ?? "" : href[1])) attrs.push(["rel", options.linkRel]);
    }
    if (n.tag === "img" && options.lazy) attrs.push(["loading", "lazy"]);
    out.push({ type: "element", tag: n.tag, attrs, children: VOID.has(n.tag) ? [] : sanitizeNodes(n.children, E, A, options), source: n.source });
  }
  return out;
}

/** Parses `html` with the hook, sanitizes it, and inserts it into node `id` (or before it, for a fragment). */
export function prerender(hook, id, html, elements, attributes, fragment, options = {}) {
  hook.insert(id, sanitizeNodes(hook.parse(html), elements, attributes, options), { before: fragment });
}
