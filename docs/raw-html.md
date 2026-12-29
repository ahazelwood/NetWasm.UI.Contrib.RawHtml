# Raw HTML in NetWasm.UI

NetWasm.UI has no raw HTML binding: text you put on the page is always text. When you do need HTML from a
string (a blog post rendered from markdown, rich text from a CMS, a help page), this package adds one. It
sanitizes by default and keeps a strict Content Security Policy working.

**See it running:** the [examples site](https://ahazelwood.github.io/NetWasm.UI.Contrib.RawHtml/) has one page per
use below, each with its code; the source is in [`samples/Examples`](../samples/Examples).

**Using an AI coding agent?** See [AI coding assistants](ai-assistants.md): an agent skill, `llms.txt`, and lines
for your project's `AGENTS.md`.

- [Install](#install)
- [HTML in place: `Html.Raw`](#html-in-place-htmlraw)
- [An element's content: `Html.InnerHtml`](#an-elements-content-htmlinnerhtml)
- [In templates](#in-templates)
- [Policies](#policies)
- [Links and images](#links-and-images)
- [Sanitized HTML as a string](#sanitized-html-as-a-string)
- [Unsafe HTML](#unsafe-html)
- [What the sanitizer removes](#what-the-sanitizer-removes)
- [Content Security Policy](#content-security-policy)
- [Prerendering](#prerendering)
- [Tests and component libraries](#tests-and-component-libraries)
- [Size](#size)
- [Troubleshooting](#troubleshooting)

## Install

```powershell
dotnet add package NwUi.Contrib.RawHtml
```

The package needs NwUi and NwUi.Browser 0.20.0 or later. Its build targets register its browser module
(`nwui.contrib.rawhtml`) in your app; there is nothing to add to `index.html` or `Program.cs`.

```csharp
using NetWasm.UI.Contrib;
```

The API is a set of static members on `Html` (C# 14 extension members), next to `Html.Text` and the element
functions. `NetWasm.UI.Contrib` is shared by the NetWasm.UI.Contrib packages, so one `using` covers all of them. To
import it in every file of a project, templates included:

```xml
<ItemGroup>
  <Using Include="NetWasm.UI.Contrib" />
</ItemGroup>
```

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
@using NetWasm.UI.Contrib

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

Or start from a built-in policy and change it. Policies are immutable: these return a new policy.

```csharp
static readonly RawHtmlPolicy Docs = RawHtmlPolicy.Default
    .With(elements: ["abbr", "kbd"], attributes: ["data-tooltip"])
    .Without(elements: ["img"]);
```

Names are lowercase HTML names (`With` and `Without` accept any case). Some things are removed whatever a policy lists; see
[What the sanitizer removes](#what-the-sanitizer-removes). Be careful with `style` (it can make content look
like part of your app, or cover it) and with `form`, `input` and `button` (a form in user content can ask your
users for passwords).

### HTML from users

For comments, posts and anything else users write, use `RawHtmlPolicy.UserContent`. It is `Default` with three
changes:

- **No `id`**, so the content can't create global names in your page (see [DOM clobbering](#dom-clobbering)).
- **Links to other sites get `rel="nofollow ugc noopener"`**, so search engines don't credit spam links to you.
- **Images load lazily** (`loading="lazy"`).

```csharp
Div(Class("comment-body"), Html.InnerHtml(comment.BodyHtml, RawHtmlPolicy.UserContent))
```

## Links and images

**Links inside raw HTML navigate within the app.** They are plain `<a href>` elements, which the router doesn't
see, so a click would load the whole app again. When the app has a router, a plain click on a link inside raw
HTML to a page of the app goes through the router instead, like `Link` (`pushState`, then the router shows the
page, and the window scrolls to the top unless the link has a `#fragment`). The browser still handles
everything else:

- Ctrl, Shift, Meta, Alt and middle clicks (open in a new tab works as usual),
- links with a `target` other than `_self`, a `download` attribute or `rel="external"`,
- links to other sites, and same-site links outside the router's base path.

In-page links (`href="#section"`, as markdown tables of contents write them) stay on the current page, also under a
`<base href>`, where the browser would otherwise resolve them against the base and leave the page.

To turn this off, set `RawHtml.InAppLinks = false` before the app starts.

**Policies can adjust links and images.** These apply after the allowlist, in both sanitizers and when prerendering:

| Method | Effect |
|---|---|
| `.WithExternalLinkRel("nofollow ugc noopener")` | Links to other sites get this `rel` (any `rel` the HTML had is replaced). Same-site links keep theirs. |
| `.WithLazyImages()` | Images get `loading="lazy"`. |
| `.WithRemoteImages(false)` | Images from other sites lose their `src`: only same-site and `data:image` images are kept. Use it against tracking pixels in emails or user content. A refused image is never requested, not even while sanitizing. |

```csharp
static readonly RawHtmlPolicy Newsletter = RawHtmlPolicy.Default.WithRemoteImages(false);
```

At build time (prerendering) the site's own address isn't known, so every absolute `http(s)://` URL counts as
another site there; relative URLs are the same site.

## Sanitized HTML as a string

`RawHtml.Sanitize(html, policy)` returns what a policy keeps, as HTML text, without putting it on the page: to
show the result next to an editor, store it, or see what was removed.

```csharp
Pre(Text(() => RawHtml.Sanitize(source.Value)))
```

It sanitizes in the browser, like the rest of the package. Outside a browser (tests, prerendering) it returns an
empty string, as raw content stays empty there. Don't use it to sanitize on a server.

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

This needs NwUi.Browser 0.23.0 or later, and nothing to set up. On older versions raw content prerenders empty and
appears when the app starts; nothing else changes. The same goes for pages that are hydrated (`NetWasmUIHydrate`),
where NwUi.Browser doesn't let packages add content.

Unsafe content is written into prerendered pages too, not sanitized. NwUi.Browser leaves out only what would break the
page, such as `<script>` and `<base>` elements; event handlers and `javascript:` URLs stay. To forbid unsafe HTML
everywhere, leave `nwui-raw` out of `trusted-types` **and** turn this off, because Trusted Types can't reach HTML that
is already in the page:

```xml
<PropertyGroup>
  <NetWasmUIContribRawHtmlPrerenderUnsafe>false</NetWasmUIContribRawHtmlPrerenderUnsafe>
</PropertyGroup>
```

## Tests and component libraries

The package targets `net10.0-netwasm` (apps) and `netstandard2.1`, like NwUi. A component library that targets
only `netstandard2.1` can use it, and components that use it run under
[NwUi.Testing](https://github.com/matengo/NetWasm.UI/blob/main/docs/testing.md)'s `TestRenderer`. There is
no browser there to sanitize with, so raw content stays empty and `RawHtml.Sanitize` returns an empty string:
test that the element is there and has the right attributes, and test the HTML itself in the browser.
[`samples/Examples.Components`](../samples/Examples.Components) is a small component library like that, with its
tests in [`samples/Examples.Components.Tests`](../samples/Examples.Components.Tests).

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
