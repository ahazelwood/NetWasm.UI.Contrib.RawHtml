# AI coding assistants

NwUi.Contrib.RawHtml is new, so AI models haven't seen it in training. Without help, an agent writes a bare
`@Html.Raw(...)` in a template, passes a value where a function is needed, or reaches for `innerHTML`. This page
shows how to give an agent the package's docs. Use one source or combine them:

| Source | What it is | Best for |
|---|---|---|
| [Lines for `AGENTS.md`](#lines-for-your-agentsmd) | A few rules to paste into your project's `AGENTS.md` | Every project that uses the package |
| [Agent skill](#the-agent-skill) | `skills/nwui-contrib-rawhtml/SKILL.md`: the API, the rules agents get wrong, examples | Agents that load skills |
| [`llms.txt`](#llmstxt-and-llms-fulltxt) | An index of the docs, and all of them in one file | Chat tools, or pasting the docs into a prompt |

NetWasm.UI has the same sources for the framework itself; see its
[AI coding assistants](https://github.com/matengo/NetWasm.UI/blob/main/docs/ai-assistants.md) guide. Give an agent
both.

## Lines for your `AGENTS.md`

`dotnet new netwasm-ui` creates an `AGENTS.md` that agents such as GitHub Copilot, Codex and Cursor read. Add
these lines to it when the project uses this package:

```markdown
## Raw HTML (NwUi.Contrib.RawHtml)

- Namespace `NetWasm.UI.Contrib`. `Html.Raw(html)` is a node; `Html.InnerHtml(html)` fills an element that has no
  other children. Pass a function (`Html.Raw(() => sig.Value)`) when the HTML changes.
- In `.nwui`: `@render(Html.Raw(x))` or `@attributes="Html.InnerHtml(x)"`, never a bare `@Html.Raw(x)` (NWRAW001).
- HTML from users: `RawHtmlPolicy.UserContent`. Never `RawUnsafe`/`InnerHtmlUnsafe` for user or CMS content.
- Custom policies go in `static readonly` fields. The CSP needs `trusted-types nwui nwui-sanitize`.
- In NwUi.Testing raw content stays empty: test the element there, the HTML in a browser.
- Docs: https://ahazelwood.github.io/NetWasm.UI.Contrib.RawHtml/llms-full.txt
```

For Claude Code, which reads `CLAUDE.md`, put `@AGENTS.md` in a `CLAUDE.md`.

## The agent skill

[`skills/nwui-contrib-rawhtml/SKILL.md`](../skills/nwui-contrib-rawhtml/SKILL.md) is the package on one page:
setup, the API, ten rules agents get wrong, links, and what to check when content is missing. The agent loads it
when a task involves raw HTML.

Copy the `skills/nwui-contrib-rawhtml` folder into your project, next to NetWasm.UI's `netwasm-ui` skill:

| Agent | Folder |
|---|---|
| GitHub Copilot (CLI, coding agent, VS Code) | `.github/skills/nwui-contrib-rawhtml/` |
| Claude Code | `.claude/skills/nwui-contrib-rawhtml/` |

Or put it in your user folder (`~/.copilot/skills/` or `~/.claude/skills/`) to use it in every project. Copy it
again when you upgrade the package.

## `llms.txt` and `llms-full.txt`

The examples site publishes two files in the [llms.txt](https://llmstxt.org) format:

- [llms.txt](https://ahazelwood.github.io/NetWasm.UI.Contrib.RawHtml/llms.txt): a summary, the rules, and a link
  to each document as raw Markdown.
- [llms-full.txt](https://ahazelwood.github.io/NetWasm.UI.Contrib.RawHtml/llms-full.txt): the README, the guide
  and the skill in one file. Attach it to a chat, or give its URL to a tool that fetches documents.

Both are rebuilt with the site, from `main`.

## Tips

- Name the package in the prompt ("use NwUi.Contrib.RawHtml"), or the agent may set `innerHTML` through
  JavaScript interop, which skips sanitizing and breaks under Trusted Types.
- Let the agent build: NWRAW001 points at the template line with a bare `@Html.Raw`.
- The [examples](https://ahazelwood.github.io/NetWasm.UI.Contrib.RawHtml/) show each use with its source; point
  the agent at the one closest to the task.
