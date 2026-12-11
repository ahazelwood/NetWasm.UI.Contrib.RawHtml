---
name: nwui-contrib-rawhtml
description: Show HTML from a string (markdown output, CMS content, user comments, help pages) in a NetWasm.UI app, sanitized, with the NwUi.Contrib.RawHtml package. Use when a NetWasm.UI component needs raw HTML, when a project references NwUi.Contrib.RawHtml, or when code uses Html.Raw, Html.InnerHtml, RawHtmlPolicy or RawHtml.Sanitize.
---

# NwUi.Contrib.RawHtml

NetWasm.UI has no raw HTML binding: text on the page is always text. This package adds one that sanitizes by
default, works under a strict Content Security Policy with Trusted Types, and prerenders.

Full documentation: https://ahazelwood.github.io/NetWasm.UI.Contrib.RawHtml/llms-full.txt (one file), or
https://github.com/ahazelwood/NetWasm.UI.Contrib.RawHtml/blob/main/docs/raw-html.md. Live examples, each with its
source: https://ahazelwood.github.io/NetWasm.UI.Contrib.RawHtml/. For NetWasm.UI itself, see its skill
(`skills/netwasm-ui/SKILL.md` in matengo/NetWasm.UI) or https://matengo.github.io/NetWasm.UI/llms-full.txt.

## Setup

```shell
dotnet add package NwUi.Contrib.RawHtml     # needs NwUi and NwUi.Browser 0.20.0 or later
```

```csharp
using NetWasm.UI.Contrib;                   // the namespace, NOT NetWasm.UI.Contrib.RawHtml
```

The package ID is `NwUi.Contrib.RawHtml`; the namespace is `NetWasm.UI.Contrib`, shared by all Contrib packages.
Nothing goes in `index.html` or `Program.cs`: the package's build targets register its browser module. To import
the namespace in every file, templates included, add `<Using Include="NetWasm.UI.Contrib" />` to the project.

## The API

| Call | What it does |
|---|---|
| `Html.Raw(html)` | A node: the sanitized HTML in place, with no element around it. |
| `Html.InnerHtml(html)` | Content for an element: the sanitized HTML becomes its children. |
| `Html.Raw(() => sig.Value)`, `Html.InnerHtml(() => sig.Value)` | Reactive: sanitized again and replaced when a signal read in the function changes. |
| `Html.Raw(html, policy)`, `Html.InnerHtml(html, policy)` | With a policy other than `RawHtmlPolicy.Default`. |
| `RawHtml.Sanitize(html, policy)` | The sanitized HTML as a string (in the browser only). |
| `Html.RawUnsafe(html)`, `Html.InnerHtmlUnsafe(html)` | No sanitizing. Only for HTML the app's own code or build produced. |
| `RawHtml.InAppLinks = false` | Before the app starts: links inside raw HTML no longer go through the router. |

```csharp
Main(H1(post.Title), Html.Raw(post.BodyHtml))
El("article", Class("post"), Html.InnerHtml(post.BodyHtml))
Div(Class("comment-body"), Html.InnerHtml(comment.BodyHtml, RawHtmlPolicy.UserContent))
```

In a `.nwui` template:

```razor
@using NetWasm.UI.Contrib

<section>@render(Html.Raw(Body))</section>
<article class="post" @attributes="Html.InnerHtml(Body)"></article>
```

## Rules agents get wrong

1. **In a template, write `@render(Html.Raw(x))`, never `@Html.Raw(x)`.** A bare `@expression` is always text,
   so it would print a type name. The build fails with NWRAW001. To fill an element, use
   `@attributes="Html.InnerHtml(x)"`.
2. **Pass a function for HTML that changes.** `Build()` runs once, so `Html.Raw(source.Value)` shows the first
   value forever. Write `Html.Raw(() => source.Value)`.
3. **An element with `Html.InnerHtml` has no other children.** `Div("Title", Html.InnerHtml(body))` is refused
   (the console logs an error). Put the title outside, or use `Html.Raw` next to other children.
4. **HTML from users gets `RawHtmlPolicy.UserContent`**: no `id`, `rel="nofollow ugc noopener"` on links to
   other sites, lazy images. Add `.WithRemoteImages(false)` against tracking pixels.
5. **Never use `RawUnsafe` or `InnerHtmlUnsafe` for anything a user, CMS editor or third party can change.**
   They take a plain string, not a function, and under Trusted Types need `nwui-raw` in the CSP.
6. **Create custom policies once, in a `static readonly` field.** Policies are immutable; `With`, `Without`,
   `WithExternalLinkRel`, `WithLazyImages` and `WithRemoteImages` return a new one.
   ```csharp
   static readonly RawHtmlPolicy Docs = RawHtmlPolicy.Default
       .With(elements: ["abbr", "kbd"], attributes: ["data-tooltip"])
       .Without(elements: ["img"]);
   ```
7. **The CSP's `trusted-types` needs `nwui nwui-sanitize`** (plus `nwui-raw` only for the unsafe forms). Without
   `nwui-sanitize`, sanitized content stays empty in browsers without `Element.setHTML()` (Safari).
8. **Sanitizing happens in the browser.** In NwUi.Testing's `TestRenderer` raw content stays empty and
   `RawHtml.Sanitize` returns `""`: test the element and its attributes there, and the HTML itself in a browser
   (Playwright). Never use `RawHtml.Sanitize` to clean HTML on a server.
9. **Markdown is not converted.** Turn it into HTML with a markdown library that works without reflection, then
   pass the HTML here.
10. **Some things are removed whatever the policy says:** `script`, `style`, `iframe`, `svg`, `math`,
    `template` and similar elements with their content, `on…` handlers, comments, and URLs other than `http:`,
    `https:`, `mailto:`, relative and `data:image/…` in `img src`. `data-*` attributes need listing by name. An
    SVG icon your own code made needs `RawUnsafe`.

## Links

A plain click on a link inside raw HTML to a page of the app goes through the router (no reload), like `Link`.
Modified clicks, `target`, `download`, `rel="external"` and links to other sites stay with the browser.
`#fragment` links stay on the page, also under `<base href>`.

## When content is missing

- It was removed by the policy: compare its element and attribute names with the policy you passed.
- Console messages start with `NetWasm.UI.Contrib.RawHtml:`; the docs' Troubleshooting table explains each.
- In tests, empty raw content is expected (rule 8).
