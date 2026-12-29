# NetWasm.UI.Contrib.RawHtml

Raw HTML for [NetWasm.UI](https://github.com/matengo/NetWasm.UI), sanitized by default. A community package:
NetWasm.UI itself deliberately has no raw HTML binding (see its `docs/security.md`), and this package keeps it that
way by living outside the core.

> **Status: 0.1, an early release** ([on NuGet](https://www.nuget.org/packages/NwUi.Contrib.RawHtml)). From the
> design discussed in [matengo/NetWasm.UI#121](https://github.com/matengo/NetWasm.UI/issues/121). Until 1.0, a minor
> version may change the API; [CHANGELOG.md](https://github.com/ahazelwood/NetWasm.UI.Contrib.RawHtml/blob/main/CHANGELOG.md) lists what changes.

```powershell
dotnet add package NwUi.Contrib.RawHtml
```

The package ID is `NwUi.Contrib.RawHtml`, like NetWasm.UI's own `NwUi` packages: the `NetWasm.` prefix on nuget.org
belongs to the NetWasm toolchain. The repository, assemblies and namespace keep the NetWasm.UI name.

```csharp
using NetWasm.UI.Contrib;

Main(H1(doc.Title), Html.Raw(doc.Body))                    // HTML in place, sanitized (like ASP.NET's @Html.Raw)
Div(Class("preview"), Html.Raw(() => preview.Value))       // reactive: replaced when it changes
Div(Html.Raw(comment.Body, RawHtmlPolicy.UserContent))     // HTML from users: no ids, rel="nofollow ugc" links
El("article", Class("post"), Html.InnerHtml(post.Body))    // an element's content, like innerHTML
Footer(Html.RawUnsafe(trustedHtml))                        // not sanitized; a CSP can forbid it
```

In a `.nwui` template: `<section>@render(Html.Raw(Body))</section>` and
`<article @attributes="Html.InnerHtml(Body)"></article>`.

**Examples: [the live examples site](https://ahazelwood.github.io/NetWasm.UI.Contrib.RawHtml/)**, one page per use with
its code (source in [`samples/Examples`](https://github.com/ahazelwood/NetWasm.UI.Contrib.RawHtml/tree/main/samples/Examples)).

**Documentation: [docs/raw-html.md](https://github.com/ahazelwood/NetWasm.UI.Contrib.RawHtml/blob/main/docs/raw-html.md)** (usage, policies, what is removed, Content Security
Policy, prerendering, testing, troubleshooting).

**Using an AI coding agent?** Give it [llms-full.txt](https://ahazelwood.github.io/NetWasm.UI.Contrib.RawHtml/llms-full.txt)
(all the docs in one file) or the [agent skill](https://github.com/ahazelwood/NetWasm.UI.Contrib.RawHtml/tree/main/skills/nwui-contrib-rawhtml),
and see [AI coding assistants](https://github.com/ahazelwood/NetWasm.UI.Contrib.RawHtml/blob/main/docs/ai-assistants.md) for lines to add to your project's `AGENTS.md`.

## How it works

- **Sanitized by default.** The browser's `Element.setHTML()` where it exists; elsewhere (Safari today) the
  package's own small allowlist sanitizer: it parses into an inert document and rebuilds only what the allowlist
  keeps, never re-parsing its output. Both get the same allowlist and URL rule. No third-party code.
- **Policies.** `RawHtmlPolicy.Default` (what markdown produces: text, headings, lists, links, images, tables,
  code), `RawHtmlPolicy.Text` (formatting only) and `RawHtmlPolicy.UserContent` (for HTML from users), or your
  own: `RawHtmlPolicy.Default.With(...)`, `.Without(...)`, or a new allowlist. Policies can also add a `rel` to
  links to other sites, make images lazy, and refuse remote images. Scripts, event handlers and `javascript:` URLs
  are always removed.
- **Links navigate within the app.** A plain click on a link inside raw HTML to a page of the app goes through
  the router, like `Link`, instead of loading the app again.
- **`RawHtml.Sanitize(html, policy)`** returns the sanitized HTML as a string, for previews.
- **Unsafe forms** (`Html.InnerHtmlUnsafe`, `Html.RawUnsafe`) for HTML you trust. Under Trusted Types they need
  the `nwui-raw` policy, so a Content Security Policy can forbid them without code changes.
- **Content Security Policy.** Recommended: `trusted-types nwui nwui-sanitize` (plus `nwui-raw` only if you use
  the unsafe forms). `nwui-sanitize` is only needed in browsers without `setHTML()`.
- **Component libraries and tests.** Like NwUi, the package also targets `netstandard2.1`: component libraries
  that target only `netstandard2.1` can use it, and components using it run under NwUi.Testing's `TestRenderer`
  (there the raw HTML stays empty: no browser to sanitize it).
- **Size.** Nothing for an app that references the package without using it. An app using every form
  downloads about 4 KB (Brotli) more, the same in every browser.

## Prerendering

With NetWasm.UI's publish-time prerendering, the content appears when the app starts. Putting it into the
prerendered page needs a generic prerender hook in NwUi.Browser that isn't released yet; this package already
uses it when it's there. Its build-time sanitizer (`build/rawhtml.prerender.mjs`) runs only while pages
prerender and is never part of the app.

`NetWasmUIContribRawHtmlPrerenderUnsafe` (default `true`) controls whether the unsafe forms are written into
prerendered pages. To ban unsafe HTML everywhere, leave `nwui-raw` out of `trusted-types` **and** set it to
`false`: Trusted Types can't reach HTML that's already in the page.

## Repository layout

- `src/NetWasm.UI.Contrib.RawHtml`: the package (C# API, `build/rawhtml.mjs`, `build/rawhtml.prerender.mjs`,
  build targets).
- `src/NetWasm.UI.Contrib.RawHtml.Analyzers`: the analyzer shipped in the package (NWRAW001).
- `samples/Examples`: the examples app, published to GitHub Pages as the live demo, with
  `samples/Examples.Components` (a `netstandard2.1` component library) and its tests.
- `samples/RawHtmlSample`: every form on a few routes, used by the tests.
- `tests/NetWasm.UI.Contrib.RawHtml.Tests`: unit tests with NwUi.Testing and Roslyn: when HTML is written,
  re-written and cleared, which policy is used, what goes to the prerender hook, and the analyzer.
  `DocsSnippets.cs` holds the documentation's examples, so they keep compiling.
- `tests/unit-js`: Node tests of the build-time sanitizer, of the browser module while prerendering, and of the
  coverage check.
- `tests/e2e`: Playwright scripts (Chromium, Firefox, WebKit): an XSS corpus through both sanitizers, the browser
  module's API under strict CSPs, the app under a strict CSP, fragments cleaned up on route changes, the
  examples app served like GitHub Pages, and prerendered pages.
- `tools`: the size report, the coverage check (`coverage.mjs`), and `pages.mjs`, which prepares a published app
  for GitHub Pages.
- `docs`: the documentation.
- `skills/nwui-contrib-rawhtml` and `llms.txt`: the docs for AI coding agents (the site also publishes
  `llms-full.txt`). `AGENTS.md` is for agents working on this repository.

```powershell
dotnet test tests/NetWasm.UI.Contrib.RawHtml.Tests
node --test tests/unit-js/*.test.mjs
dotnet publish samples/RawHtmlSample -c Release
node tests/e2e/api3.mjs <path to playwright package>
```

Every change comes with tests, and CI fails if coverage drops below the minimums in `coverage.json`
(`tools/coverage.mjs` checks the C# results). [AGENTS.md](AGENTS.md) says what each kind of change needs tested.

## Releasing

`.github/workflows/release.yml` publishes when a `v*` tag is pushed, after every CI check passes on the tagged
commit: it pushes the package to NuGet, creates a GitHub release with the `.nupkg` and the changelog section, then
deploys the examples site, built from the released package, to GitHub Pages.

It is already set up. NuGet uses Trusted Publishing, so no API key is stored: a policy on nuget.org (package owner
`wisewebbyone`, this repository, workflow `release.yml`, package `NwUi.Contrib.RawHtml`) and the repository variable
`NUGET_USER`. Pages uses GitHub Actions as its source, and the `github-pages` environment allows `main` and `v*`
tags. `.github/workflows/pages.yml` redeploys the examples site from `main` between releases.

The release job then waits for approval, in the workflow's run on GitHub (Review deployments): the `release` environment
names who can give it (Settings > Environments > release). Nothing is published before that.

For each release, in a pull request first:

1. `VersionPrefix` in `Directory.Build.props` is the version (for `v0.2.0-preview.1`, `0.2.0`).
2. `CHANGELOG.md` has a `## [x.y.z] - yyyy-mm-dd` section; it becomes the release notes.
3. The lines in `src/NetWasm.UI.Contrib.RawHtml/PublicAPI.Unshipped.txt` move to `PublicAPI.Shipped.txt`.

The workflow refuses to publish if any of the three is missing. Then tag the merged commit and push the tag:

```powershell
git tag -a vX.Y.Z -m "NwUi.Contrib.RawHtml X.Y.Z"
git push origin vX.Y.Z
```

After the release, set `PackageValidationBaselineVersion` in the package's project file to the released version,
so the next pack fails on a breaking change against it.

## Security

Please report vulnerabilities privately; see [SECURITY.md](https://github.com/ahazelwood/NetWasm.UI.Contrib.RawHtml/blob/main/SECURITY.md).

## License

MIT
