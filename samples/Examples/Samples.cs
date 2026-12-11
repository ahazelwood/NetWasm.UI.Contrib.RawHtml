using System.Collections.Generic;
using Examples.Components;

namespace Examples;

/// <summary>
/// The HTML the demos show: what a CMS, a markdown library or your users would send. Each sample includes things
/// the sanitizer removes (scripts, event handlers, javascript: URLs), so the demos show that too.
/// </summary>
internal static class Samples
{
    public const string BlogPost = """
        <nav class="toc"><a href="#why">Why raw HTML?</a> · <a href="#how">How</a> · <a href="#safe">Is it safe?</a></nav>
        <h2 id="why">Why raw HTML?</h2>
        <p>Content often arrives as HTML: from a <strong>CMS</strong>, a <em>markdown</em> library or an API.
        <img src="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAIAAACQkWg2AAAAJklEQVR4nGOoifkPR/pXj8IRLnGGQaiBGEXI4oNRwyAM1poRGA8AICrQEBSMdtwAAAAASUVORK5CYII=" width="32" height="32" alt="A small checkered square"></p>
        <h2 id="how">How</h2>
        <ol><li>Get the HTML.</li><li>Pass it to <code>Html.Raw</code>.</li><li>There is no step 3.</li></ol>
        <table><thead><tr><th>Form</th><th>Puts the HTML</th></tr></thead>
        <tbody><tr><td><code>Html.Raw</code></td><td>where it's written</td></tr>
        <tr><td><code>Html.InnerHtml</code></td><td>inside an element</td></tr></tbody></table>
        <h2 id="safe">Is it safe?</h2>
        <blockquote>Only what the policy lists is kept.</blockquote>
        <p onclick="alert('not kept')">This paragraph had an onclick. <a href="javascript:alert(1)">This link</a> had a javascript: URL.</p>
        <script>alert("not kept")</script>
        <p><a href="https://github.com/ahazelwood/NetWasm.UI.Contrib.RawHtml">Links to other sites</a> are kept as they are.</p>
        """;

    public const string PreviewStarter = """
        <h3>Try it</h3>
        <p>Edit this HTML. <b>Bold</b>, <a href="https://example.com">links</a> and lists are kept:</p>
        <ul><li>one</li><li>two</li></ul>
        <p>These are removed: <img src="x" onerror="alert(1)"> <script>alert(2)</script> <a href="javascript:alert(3)">this link's URL</a>.</p>
        """;

    public static readonly IReadOnlyList<Comment> Comments =
    [
        new(1, "Ada", "<p>Great post! My notes are <a href=\"https://notes.example/raw-html\">on my blog</a>.</p>"),
        new(2, "Grace", "<p>See also <a href=\"article\">the blog post example</a>. <img src=\"data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7\" alt=\"\"></p>"),
        new(3, "Mallory", "<p id=\"nwuiPrerender\" onmouseover=\"steal()\">Nothing to see here<script>steal()</script></p>"),
    ];

    public const string ReleaseNotes = """
        <h4 id="intro">Release notes</h4>
        <p><strong>Faster</strong> startup, see <a href="https://example.com/notes">the notes</a>.
        <abbr title="Trusted Types" data-tooltip="A browser API that guards innerHTML">TT</abbr> support.</p>
        <img src="https://images.example/screenshot.png" alt="A screenshot">
        """;

    // Relative links resolve against <base href>, so they work wherever the site is served.
    public const string Menu = """
        <h4>Menu from the CMS</h4>
        <ul>
          <li><a href="article">Blog post</a>: routed, no reload</li>
          <li><a href="comments">User comments</a>: routed, no reload</li>
          <li><a href="https://matengo.github.io/NetWasm.UI/">NetWasm.UI</a>: another site, so the browser loads it</li>
        </ul>
        """;

    // Markup from this app's own code: no user can change it.
    public const string LogoSvg = """
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="72" height="72" role="img" aria-label="Logo">
          <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7c5cff"/><stop offset="1" stop-color="#2fd5c5"/></linearGradient></defs>
          <rect width="64" height="64" rx="14" fill="url(#g)"/><path d="M18 46V18h6l16 18V18h6v28h-6L24 28v18z" fill="#fff"/>
        </svg>
        """;
}
