# Raw HTML in NetWasm.UI

NetWasm.UI has no raw HTML binding: text you put on the page is always text. When you do need HTML from a
string (a blog post rendered from markdown, rich text from a CMS, a help page), this package adds one. It
sanitizes by default and keeps a strict Content Security Policy working.

- [Install](#install)
- [HTML in place: `Html.Raw`](#html-in-place-htmlraw)
- [An element's content: `Html.InnerHtml`](#an-elements-content-htmlinnerhtml)
- [In templates](#in-templates)
- [Policies](#policies)
- [Unsafe HTML](#unsafe-html)
- [What the sanitizer removes](#what-the-sanitizer-removes)
- [Content Security Policy](#content-security-policy)
- [Prerendering](#prerendering)
- [Tests and component libraries](#tests-and-component-libraries)
- [Size](#size)
- [Troubleshooting](#troubleshooting)

## Install

```powershell
dotnet add package NetWasm.UI.Contrib.RawHtml
```

The package needs NwUi and NwUi.Browser 0.20.0 or later. Its build targets register its browser module
(`nwui.contrib.rawhtml`) in your app; there is nothing to add to `index.html` or `Program.cs`.

```csharp
using NetWasm.UI.Contrib.RawHtml;
```

The API is a set of static members on `Html` (C# 14 extension members), next to `Html.Text` and the element
functions.

## HTML in place: `Html.Raw`

`Html.Raw(html)` puts the sanitized HTML where it's written, with no element around it, as `@Html.Raw` does in
ASP.NET. It is a node, so it goes anywhere a child element can:

```csharp
Main(H1(doc.Title), Html.Raw(doc.BodyHtml))
```

Give it a function to make it reactive. The HTML is sanitized again and replaces the old nodes each time a
signal the function reads changes:

```csharp
var preview = new Signal<string>("");
Div(Class("preview"), Html.Raw(() => preview.Value))
```

The nodes are removed when the scope they belong to ends: when a `Show`/`When` hides them, an `Each` item goes
away, or the router leaves the route.

## An element's content: `Html.InnerHtml`

`Html.InnerHtml(html)` sets the content of the element it's given to, like the DOM's `innerHTML` (but
sanitized). It is content for an element, like a class or an attribute, not a node:

```csharp
El("article", Class("post"), Html.InnerHtml(post.BodyHtml))
```

It has a reactive form too, `Html.InnerHtml(() => html.Value)`. Use it when the HTML should fill an element that
carries your classes, attributes or event handlers, or in a template's `@attributes`.

The element must have no other children: `Div("Title", Html.InnerHtml(body))` would lose `"Title"` when the
HTML goes in, so the package refuses it, leaves the element as it is and logs an error to the console. Use
`Html.Raw` next to other children instead.

## In templates

In a `.nwui` template, insert HTML in place with `@render`, and fill an element with `@attributes`:

```razor
@using NetWasm.UI.Contrib.RawHtml

<section>@render(Html.Raw(Body))</section>
<article class="post" @attributes="Html.InnerHtml(Body)"></article>
```

Write `@render(Html.Raw(...))`, not a bare `@Html.Raw(...)`: in a template, a bare `@expression` is always
text, so it would show the name of a type instead of the HTML. The package's analyzer reports that as a build
error (NWRAW001). `Html.InnerHtml(...)` converts to `Content[]`, so it can be the whole `@attributes` value.

## Policies

A policy is the allowlist: the HTML elements and the attributes that survive. Everything else is removed;
for an element, together with its content.

| Policy | Elements | Attributes |
|---|---|---|
| `RawHtmlPolicy.Default` (used when you give none) | What markdown produces: paragraphs, headings, lists, links, images, tables, code, quotes, formatting (`b`, `i`, `em`, `strong`, `code`, `mark`, …), `details`/`summary`, and sectioning elements (`section`, `article`, `header`, `footer`, `nav`, `aside`, `figure`, `div`, `span`) | `href`, `src`, `alt`, `title`, `class`, `id`, `colspan`, `rowspan`, `start`, `reversed`, `lang`, `dir`, `width`, `height`, `open` |
| `RawHtmlPolicy.Text` | Formatting only: `p`, `br`, `b`, `strong`, `i`, `em`, `u`, `s`, `code`, `pre`, `blockquote`, `ul`, `ol`, `li`; no links or images | `lang`, `dir` |

Pass a policy as the second argument:

```csharp
Div(Class("comment"), Html.Raw(comment.Body, RawHtmlPolicy.Text))
```

Or make your own. Create it once, in a static field: the browser module keeps a copy of each policy it's given.

```csharp
static readonly RawHtmlPolicy Docs = new(
    elements: ["p", "h2", "h3", "ul", "ol", "li", "a", "code", "pre", "kbd", "table", "tr", "th", "td"],
    attributes: ["href", "class"]);

Html.Raw(page.Html, Docs)
```

Names are lowercase HTML names. Some things are removed whatever a policy lists; see
[What the sanitizer removes](#what-the-sanitizer-removes). Be careful with `style` (it can make content look
like part of your app, or cover it) and with `form`, `input` and `button` (a form in user content can ask your
users for passwords).

## Unsafe HTML

For HTML you trust completely, such as pages your own build produced, there are unsanitized forms:

```csharp
Footer(Html.RawUnsafe(trustedHtml))
Div(Class("legal"), Html.InnerHtmlUnsafe(trustedHtml))
```

They put the HTML in as it is. `<script>` elements in it don't run (browsers never run scripts in HTML set from
a string), but event handler attributes and `javascript:` URLs do. Never pass them anything a
user, a CMS editor or a third party can influence. They take a string only, not a function: unsafe content
shouldn't change after the page is built.

Under Trusted Types they need their own policy name, `nwui-raw`. Leave it out of the CSP and the unsafe forms
are blocked: the content stays empty, an error is logged, and the rest of the app keeps running. That lets a
CSP forbid unsafe HTML without a code change.

## What the sanitizer removes

In browsers with `Element.setHTML()` (the HTML Sanitizer API) the package uses it; elsewhere (Safari, when
this was written) it uses its own small allowlist sanitizer: it parses the HTML into an inert document, where
nothing runs or loads, and builds new elements from it, copying only what the policy allows. Its output is
never parsed again. Both get the same allowlist and the same URL rule, so the result is the same in every
browser. The package has no third-party code.

Always removed, whatever the policy:

- **Elements a browser parses specially or that load or embed things:** `script`, `style`, `template`,
  `iframe`, `object`, `embed`, `base`, `noscript`, `textarea`, `title`, `xmp`, `noembed`, `noframes`,
  `plaintext`, `svg` and `math` (with everything inside them).
- **Event handler attributes** (`onclick`, `onerror`, any `on…`).
- **Unsafe URLs:** `href` and `src` are kept only if they are `http:`, `https:`, `mailto:` or have no scheme
  (relative URLs, `#fragment`). `img src` may also be a `data:image/` URL in PNG, GIF, JPEG, WebP or AVIF.
  `javascript:`, `data:text/html`, `vbscript:` and the rest are removed, however they are spelled.
- **Comments**, and any element or attribute not in the policy (`data-*` attributes included, unless the
  policy lists them by name).
- **`id` and `name` values starting with `nwui`** (after any underscores), so content can't shadow NetWasm.UI's
  own global names; see [DOM clobbering](#dom-clobbering).

Text always stays text: `<` in the input never becomes markup that wasn't there.

The sanitizer makes HTML safe to show, not correct. It doesn't fix broken markup beyond what the browser's
parser does, and doesn't turn markdown into HTML: use a markdown library for that, then pass its output here.

### DOM clobbering

The browser makes an element with `id="x"` (or a form element with `name="x"`) available as the global `x`,
when the window has no `x` of its own. `RawHtmlPolicy.Default` keeps `id`, because markdown gives headings ids
for `#section` links, so HTML from users can create global names. The package protects its own globals and
NetWasm.UI's. If your own code reads an optional global, such as `window.appConfig ?? defaults`, HTML containing
`<p id="appConfig">` changes what it reads. Either check the value's type rather than only that it exists, or use
a policy without `id` for content from users.

## Content Security Policy

The package works under the strict policy in NetWasm.UI's [security guide](https://github.com/matengo/NetWasm.UI/blob/main/docs/security.md#content-security-policy).
Add its Trusted Types policy names to the `trusted-types` directive:

```
trusted-types nwui nwui-sanitize
```

| Name | When it's needed |
|---|---|
| `nwui` | NetWasm.UI's own templates (already in the strict policy). |
| `nwui-sanitize` | Sanitized HTML in browsers without `setHTML()`: the fallback sanitizer's inert parse. Without it, sanitized content stays empty in those browsers and an error is logged. |
| `nwui-raw` | Only if you use `Html.InnerHtmlUnsafe` or `Html.RawUnsafe`. Leave it out to forbid them. |

`require-trusted-types-for 'script'` stays on: the package never sets `innerHTML` without one of these policies.

## Prerendering

With NetWasm.UI's [publish-time prerendering](https://github.com/matengo/NetWasm.UI/blob/main/docs/deployment.md#prerendering),
raw HTML is written into the prerendered pages too, sanitized with the same policy by a build-time sanitizer
(`build/rawhtml.prerender.mjs` in the package). That file runs only while pages prerender; it is not copied
into your app and browsers never download it.

This needs a generic prerender hook in NwUi.Browser that isn't released yet. With NwUi.Browser 0.20.0, raw
content prerenders empty and appears when the app starts; nothing else changes. When the hook is released,
the package uses it with no change on your side.

Unsafe content is written into prerendered pages as it is, like the app shows it. To forbid unsafe HTML
everywhere, leave `nwui-raw` out of `trusted-types` **and** turn this off, because Trusted Types can't reach
HTML that is already in the page:

```xml
<PropertyGroup>
  <NetWasmUIContribRawHtmlPrerenderUnsafe>false</NetWasmUIContribRawHtmlPrerenderUnsafe>
</PropertyGroup>
```

## Tests and component libraries

The package targets `net10.0-netwasm` (apps) and `netstandard2.1`, like NwUi. A component library that targets
only `netstandard2.1` can use it, and components that use it run under
[NwUi.Testing](https://github.com/matengo/NetWasm.UI/blob/main/docs/testing.md)'s `TestRenderer`. There is
no browser there to sanitize with, so raw content stays empty: test that the element is there and has the
right attributes, and test the HTML itself in the browser.

## Size

An app that references the package without calling it pays nothing. An app that uses every form downloads
about 4 KB (Brotli) more, in every browser: the browser module and the C# binding. The build-time sanitizer
isn't part of that, because it never reaches the app.

## Troubleshooting

All messages start with `NetWasm.UI.Contrib.RawHtml:` in the browser console.

| Message | Cause | Fix |
|---|---|---|
| `Html.InnerHtml replaces an element's children, but this element has its own.` | The element with `Html.InnerHtml` has other children. | Put the raw content in an element of its own, or use `Html.Raw`. |
| `sanitizing failed. Under Trusted Types, add nwui-sanitize …` | A browser without `setHTML()` under a CSP whose `trusted-types` lacks `nwui-sanitize`. | Add `nwui-sanitize`. |
| `unsafe HTML (Html.InnerHtmlUnsafe, Html.RawUnsafe) was blocked. …` | An unsafe form under a CSP whose `trusted-types` lacks `nwui-raw`. | Add `nwui-raw` if you meant to allow unsafe HTML; otherwise use the sanitized form. |
| `the build-time sanitizer failed to load; …` | While prerendering, `rawhtml.prerender.mjs` couldn't be imported. | Check the package is restored. Sanitized content isn't prerendered and appears when the app starts. |

Content that is unexpectedly missing was usually removed by the policy: check its element and attribute names
against the policy you passed. Comments and `svg` are always removed, and `data-*` attributes unless the
policy lists them.

If you register the browser module yourself (a custom bundle), set
`<NetWasmUIContribRawHtmlAddModule>false</NetWasmUIContribRawHtmlAddModule>` and register `build/rawhtml.mjs`
as the module `nwui.contrib.rawhtml`.

Found a way past the sanitizer? Please report it privately: see [SECURITY.md](../SECURITY.md).
