# Changelog

All notable changes to NetWasm.UI.Contrib.RawHtml. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow [SemVer](https://semver.org/);
before 1.0, a minor version may break the API.

## [0.1.0] - 2026-12-11

First release. Built and tested against NwUi and NwUi.Browser 0.20.0.

- `Html.Raw(html)` and `Html.Raw(() => html)`: sanitized HTML in place, like ASP.NET's `@Html.Raw`, replaced
  when a signal it reads changes and removed when its scope ends.
- `Html.InnerHtml(html)` and `Html.InnerHtml(() => html)`: sanitized HTML as the content of an element.
- `RawHtmlPolicy.Default` (what markdown produces), `RawHtmlPolicy.Text` (formatting only) and custom policies.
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
- Documentation: [docs/raw-html.md](docs/raw-html.md).
