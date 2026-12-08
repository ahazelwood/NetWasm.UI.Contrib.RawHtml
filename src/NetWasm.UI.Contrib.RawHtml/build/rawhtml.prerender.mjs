// NetWasm.UI.Contrib.RawHtml's build-time sanitizer: used only while pages prerender (rawhtml.mjs imports it by path, from the
// nwui.contrib.rawhtml.sanitizer option its build targets set). Never bundled into apps, never downloaded by browsers.
//
// It sanitizes the plain nodes NwUi.Browser's prerender hook parses, with the same allowlist as the browser paths:
// allowed HTML elements by name, allowed attributes by name (never on*), text. Safety rests on the output, not on
// parsing like a browser: elements a browser parses specially are never allowed (NEVER), so the hook escapes all
// text; href and src are checked after decoding character references, and dropped if anything that looks like one
// is left. Where the hook's parser differs from a browser (implied end tags, tables), the structure may differ a
// little; the app replaces the content when it starts, sanitizing again in the browser.

const NEVER = new Set(["script", "style", "textarea", "title", "noscript", "xmp", "iframe", "noembed", "noframes",
  "plaintext", "template", "svg", "math", "base", "object", "embed"]);
const VOID = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"]);
const SAFE_URL = /^(?:https?:|mailto:|[^:]*$)/i, IMAGE_DATA = /^data:image\/(?:png|gif|jpe?g|webp|avif);/i;
const NAMED = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };

function decodeEntities(s) {
  return s.replace(/&(?:#(\d+);?|#[xX]([0-9a-fA-F]+);?|([a-zA-Z]+);)/g, (m, dec, hex, name) => {
    if (name) return NAMED[name] ?? m;
    const cp = dec !== undefined ? Number(dec) : parseInt(hex, 16);
    return cp > 0 && cp <= 0x10ffff && !(cp >= 0xd800 && cp <= 0xdfff) ? String.fromCodePoint(cp) : "�";
  });
}

function safeUrlValue(name, tag, value) {
  // The URL parser ignores leading and trailing C0 controls and spaces, and tabs and newlines anywhere.
  const v = value.replace(/^[\u0000- ]+|[\u0000- ]+$/g, "").replace(/[\t\n\r]/g, "");
  if (/&[a-zA-Z0-9#]/.test(v)) return false;   // a reference decodeEntities didn't know: fail closed
  return SAFE_URL.test(v) || (name === "src" && tag === "img" && IMAGE_DATA.test(v));
}

/** Plain nodes (the hook's shape) -> only what the allowlist keeps. */
export function sanitizeNodes(nodes, elements, attributes) {
  const E = elements instanceof Set ? elements : new Set(elements.map(e => e.toLowerCase()).filter(e => !NEVER.has(e)));
  const A = attributes instanceof Set ? attributes : new Set(attributes.map(a => a.toLowerCase()).filter(a => !a.startsWith("on")));
  const out = [];
  for (const n of nodes) {
    if (n.type === "text") { out.push({ type: "text", data: n.data, source: n.source }); continue; }
    if (n.type !== "element" || !E.has(n.tag)) continue;
    const attrs = [];
    for (const [name, value] of n.attrs) {
      if (!A.has(name)) continue;
      if ((name === "href" || name === "src") && !safeUrlValue(name, n.tag, n.source ? decodeEntities(value) : value)) continue;
      attrs.push([name, value]);
    }
    out.push({ type: "element", tag: n.tag, attrs, children: VOID.has(n.tag) ? [] : sanitizeNodes(n.children, E, A), source: n.source });
  }
  return out;
}

/** Parses `html` with the hook, sanitizes it, and inserts it into node `id` (or before it, for a fragment). */
export function prerender(hook, id, html, elements, attributes, fragment) {
  hook.insert(id, sanitizeNodes(hook.parse(html), elements, attributes), { before: fragment });
}
