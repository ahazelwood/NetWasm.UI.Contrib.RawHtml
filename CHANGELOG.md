# Changelog

All notable changes to NetWasm.UI.Contrib.RawHtml. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow [SemVer](https://semver.org/);
before 1.0, a minor version may break the API.

## [Unreleased]

No API or behaviour changes.

- Tested on NwUi and NwUi.Browser 0.24.0 (with NetWasm.Sdk 0.18.1) as well as 0.20.0, which stays the oldest supported
  version. CI runs the packed package on both.
- The docs say what prerendering does now that NwUi.Browser has the hook this package was waiting for: on 0.23.0 or
  later, raw HTML is written into prerendered pages. That includes the unsafe forms, unless
  `NetWasmUIContribRawHtmlPrerenderUnsafe` is `false`. 0.1.0 and 0.1.1 do the same.
- The package's copyright says that it is MIT-licensed.
- For contributors: the coverage check merges several reports of the same package line by line. Only the last report
  counted before.

## [0.1.1] - 2026-12-11

No API or behaviour changes; the package's code is the same as 0.1.0.

- The package README (shown on nuget.org) is updated for after the first release.
- Packing now compares the API with 0.1.0 and fails on a breaking change.
- Docs for AI coding agents: an agent skill (skills/nwui-contrib-rawhtml/SKILL.md), `llms.txt` and
  [docs/ai-assistants.md](docs/ai-assistants.md), with lines to paste into a project's `AGENTS.md`.
- The examples site is redone in the NetWasm.UI style: one page per example, each with its source.

## [0.1.0] - 2026-12-11

First release, as the NuGet package `NwUi.Contrib.RawHtml`. Built and tested against NwUi and NwUi.Browser 0.20.0.

- `Html.Raw(html)` and `Html.Raw(() => html)`: sanitized HTML in place, like ASP.NET's `@Html.Raw`, replaced
  when a signal it reads changes and removed when its scope ends.
- `Html.InnerHtml(html)` and `Html.InnerHtml(() => html)`: sanitized HTML as the content of an element.
- `RawHtmlPolicy.Default` (what markdown produces), `RawHtmlPolicy.Text` (formatting only),
  `RawHtmlPolicy.UserContent` (HTML from users: no ids, `rel="nofollow ugc noopener"` on links to other sites,
  lazy images) and custom policies, built from scratch or with `With`/`Without`.
- Policy settings for links and images: `WithExternalLinkRel`, `WithLazyImages`, and `WithRemoteImages(false)`,
  which refuses images from other sites without ever requesting them.
- Links inside raw HTML navigate within the app: a plain click on a link to a page of the app goes through the
  router, like `Link`. In-page `#links` stay on the page under a `<base href>`. `RawHtml.InAppLinks = false`
  turns it off.
- `RawHtml.Sanitize(html, policy)`: the sanitized HTML as a string.
- Everything is in the `NetWasm.UI.Contrib` namespace, shared by the NetWasm.UI.Contrib packages.
- `Html.InnerHtmlUnsafe` and `Html.RawUnsafe` for trusted HTML, blocked unless the CSP's `trusted-types` lists
  `nwui-raw`.
- Sanitizing with the browser's `Element.setHTML()`, or the package's own allowlist sanitizer where it's missing
  (Safari); scripts, event handlers, `javascript:` URLs, `svg`/`math` and comments are always removed.
- An analyzer (NWRAW001) that makes a bare `@Html.Raw(...)` in a `.nwui` template a build error, since it would
  show as text; write `@render(Html.Raw(...))`.
- Protection against DOM clobbering of NetWasm.UI's globals: `id` and `name` values starting with `nwui` are
  removed.
- Works under a strict Content Security Policy with Trusted Types (`trusted-types nwui nwui-sanitize`).
- Prerendering support through NwUi.Browser's generic prerender hook, once it's released; the build-time
  sanitizer never reaches the app.
- Targets `net10.0-netwasm` and `netstandard2.1`, so component libraries and NwUi.Testing can use it.
- Documentation: [docs/raw-html.md](docs/raw-html.md), and an examples app, also published as a live site:
  [samples/Examples](samples/Examples).
