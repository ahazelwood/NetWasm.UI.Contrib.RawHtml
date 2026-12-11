# Instructions for coding agents

Read this before changing anything in this repository. It applies to people too; it is written for automated
coding assistants because they read it first.

NwUi.Contrib.RawHtml puts HTML from outside the app into a NetWasm.UI page, sanitized. A bug here is usually a
security bug (an XSS), so every change comes with tests, and coverage never goes down.

## Every change: tests and coverage

A pull request is ready only when all of these hold:

1. **New or changed behavior has tests that fail without the change.** Write the test first, or check that it
   fails when you revert the change. A test that passes either way covers nothing.
2. **Coverage stays at or above `coverage.json`.** CI fails below it. Today that is 100 % of lines and branches in
   the package, 100 % / 95 % in the analyzer, and 100 % / 95 % / 100 % (lines, branches, functions) in the
   build-time sanitizer. If coverage goes up, raise the minimum in the same pull request. Lower it only with a
   reason in the pull request description, never to make CI pass.
3. **Covered means checked, not just run.** Each test asserts the result: the HTML that was kept, the attribute
   that was removed, the URL that was never requested. A line that runs without an assertion about its effect
   doesn't count, even though the report says it is covered.
4. **Code a coverage tool can't see is tested where it runs.** The browser module (`build/rawhtml.mjs`) and the
   `[JSImport]` host only run in a browser: test them in the Playwright E2E scripts in `tests/e2e`, in Chromium,
   Firefox and WebKit, with the native Sanitizer API and with the fallback. Say in the pull request which E2E
   checks cover the change.
5. **Don't exclude code from coverage** (`[ExcludeFromCodeCoverage]`, ignore comments) to reach a number. If
   something truly can't be tested, say why in the pull request.

### What to test, by kind of change

- **Sanitizing or a policy.** The element or attribute is kept when the policy lists it and removed when it
  doesn't. Check URL attributes with `javascript:`, `data:`, mixed case, whitespace and entities. Add a hostile
  sample to `tests/e2e/corpus.json` (the prerender E2E checks the build-time output in three browsers), and make
  the same change, with tests, in both sanitizers: the browser module and `rawhtml.prerender.mjs`.
- **Anything that can load a resource** (images, links, `srcset`). Check in E2E that a refused URL is never
  requested, not only that it is missing from the DOM.
- **Public API.** A unit test for each new member, the member in `PublicAPI.Unshipped.txt`, a snippet in
  `tests/NetWasm.UI.Contrib.RawHtml.Tests/DocsSnippets.cs` that compiles what the docs show, and a line in
  `CHANGELOG.md`.
- **Anything users see in the API or the docs.** Update the docs for coding agents in the same pull request:
  `skills/nwui-contrib-rawhtml/SKILL.md` (the API table and the rules), `llms.txt`, and the `AGENTS.md` lines in
  `docs/ai-assistants.md`. Their code must match the real API: copy it from `DocsSnippets.cs`.
- **The analyzer.** A test that reports the diagnostic and one that doesn't, for each new case.
- **Prerendering.** A Node test in `tests/unit-js`, and the prerender E2E if the output HTML changes.
- **The examples site** (`samples/Examples`). `tests/e2e/examples-e2e.mjs` covers each page in three engines,
  served under a sub-path like GitHub Pages. Add checks for a new page or demo, and keep each demo file small
  and idiomatic: the site shows it as the example people copy.

## Running the checks

```sh
dotnet test tests/NetWasm.UI.Contrib.RawHtml.Tests --collect:"XPlat Code Coverage" --results-directory artifacts/coverage
node tools/coverage.mjs artifacts/coverage
node --test --experimental-test-coverage tests/unit-js/*.test.mjs
```

The CI workflow (`.github/workflows/ci.yml`) runs these, then the size budget and the E2E scripts against the
packed package. Follow the same steps to run the E2E scripts locally.

## Other rules

- The package is security-sensitive: keep it dependency-free, and keep the default policy strict. A change that
  allows more by default needs a reason in the pull request.
- Keep the Wasm size within `size-budget.json`. Don't use the Unicode-aware `char` APIs in the package (they pull
  large tables into the Wasm).
- Shipped API is checked by package validation against the last release: don't remove or change a public member.
