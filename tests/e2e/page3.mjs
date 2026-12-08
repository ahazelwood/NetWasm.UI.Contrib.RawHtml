import { definePolicy, setHtml, sanitizeWithFallback } from "./rawhtml.mjs";
const ELEMENTS = "p br hr h1 h2 h3 h4 h5 h6 b strong i em u s del ins sub sup mark small code pre kbd blockquote ul ol li dl dt dd a img table thead tbody tfoot tr th td caption span div figure figcaption details summary section article header footer nav aside";
const ATTRS = "href src alt title class id colspan rowspan start reversed lang dir width height open";
const id = definePolicy(ELEMENTS, ATTRS);
window.__fired = 0; window.alert = () => { window.__fired++; };
const V = [
  `<img src=x onerror=alert(1)>`, `<img src="https://ok.example/a.png" alt="a" width="10">`,
  `<a href="javascript:alert(1)">x</a>`, `<a href="https://ok.example" target="_blank" class="c">ok</a>`,
  `<script>alert(1)<\/script><b>bold</b>`, `<svg><g onload=alert(1)></g></svg>`,
  `<iframe src="https://example.com"></iframe>`, `<form action="javascript:alert(1)"><button>go</button></form>`,
  `<math><mtext><table><mglyph><style><img src=x onerror=alert(1)>`,
  `<p style="color:red" class="c" id="i" data-x="1">styled</p>`, `<base href="https://evil.example/">`,
  `<noscript><p title="</noscript><img src=x onerror=alert(1)>"></noscript>`,
  `<table><tr><td colspan="2">c</td></tr></table>`, `<pre><code class="language-cs">var x = 1 &lt; 2;</code></pre>`,
  `<a href="data:text/html,<script>alert(1)</script>">d</a>`, `<img src="data:image/png;base64,AAAA">`,
  `<details open><summary>s</summary>t</details>`, `<!-- c --><p>after comment</p>`,
  `<div id="x"><input autofocus onfocus=alert(1)></div>`, `<a href="  JaVaScRiPt:alert(1)">ws</a>`,
  // more mutation and namespace cases, including published DOMPurify bypasses
  `<svg><style><img src=x onerror=alert(1)></style></svg>`,
  `<math><mi><a href="javascript:alert(1)">m</a></mi></math>`,
  `<a href="java&#x09;script:alert(1)">tab</a>`, `<a href="&#106;avascript:alert(1)">ent</a>`,
  `<img src="x" onerror="alert(1)" srcset="y">`, `<p onclick="alert(1)" ONCLICK="alert(1)">c</p>`,
  `<template><img src=x onerror=alert(1)></template>`, `<style>*{color:red}</style><p>s</p>`,
  `<textarea><img src=x onerror=alert(1)></textarea>`, `<title><img src=x onerror=alert(1)></title>`,
  `<select><option><img src=x onerror=alert(1)></option></select>`,
  `<table><tr><td><img src=x onerror=alert(1)>`, `<p>unclosed <b>bold <i>both</p>`,
  `<form><math><mtext></form><form><mglyph><style></math><img src onerror=alert(1)>`,
  `<svg></p><style><a id="</style><img src=1 onerror=alert(1)>">`,
  `<math><mtext><table><mglyph><style><!--</style><img title="--&gt;&lt;img src=1 onerror=alert(1)&gt;">`,
  `<a href="data:image/png;base64,AAAA">d</a>`, `<img src="data:image/svg+xml;base64,PHN2Zz4=">`,
  `<a href="//ok.example/path">protocol-relative</a>`, `<a href="mailto:a@b.example">mail</a>`,
  `<img src=x onerror=alert(1)//`, `<<img src=x onerror=alert(1)//>>`, `<a/href="javascript:alert(1)">slash</a>`,
  `<h1>Title</h1><p>Para with <a href="/rel">link</a> and <code>x &amp;&amp; y</code></p><ul><li>a</li></ul>`,
];
const box = () => { const d = document.createElement("div"); document.body.append(d); return d; };
const out = { native: typeof Element.prototype.setHTML === "function", cases: [] };
for (const v of V) {
  let native = null;
  if (out.native) { const n = box(); setHtml(n, v, id, false); native = n.innerHTML; }
  let own; try { own = sanitizeWithFallback(v, id); } catch (e) { own = "ERR " + e.message; }
  const live = box(); setHtml(live, v, id, false); // live insert (the fallback when setHTML is removed)
  out.cases.push({ v, native, own, same: native === null ? "n/a" : native === own });
}
await new Promise(r => setTimeout(r, 1500));
out.fired = window.__fired;
window.__results = out;
