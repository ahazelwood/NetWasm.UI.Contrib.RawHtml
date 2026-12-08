# Security policy

This package sanitizes untrusted HTML, so a bypass is a security issue.

## Reporting a vulnerability

Please **don't open a public issue**. Report it privately through GitHub:
[Security → Report a vulnerability](https://github.com/ahazelwood/NetWasm.UI.Contrib.RawHtml/security/advisories/new).

Useful to include: the HTML input, the policy used, the browser and version, whether the native `setHTML()` path
or the package's fallback sanitizer was used (or prerendering), and what ran or survived.

You'll get an answer within a week. Fixes are released as a patch version with a GitHub security advisory.

## Scope

- The sanitized forms (`Html.Raw`, `Html.RawFragment`) letting script run, a handler or `javascript:` URL
  through, or an element outside the policy's allowlist, in the browser or in prerendered pages.
- The unsafe forms (`Html.RawUnsafe`, `Html.RawFragmentUnsafe`) working when the Content Security Policy's
  `trusted-types` directive doesn't list `nwui-raw`.

Out of scope: HTML passed to the unsafe forms doing what HTML does, and the browser's own `setHTML()` behaviour
(report those to the browser vendor).

## Supported versions

The latest released version.
