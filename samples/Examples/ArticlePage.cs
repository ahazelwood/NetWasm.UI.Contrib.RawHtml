using NetWasm.UI;
using NetWasm.UI.Contrib;
using static NetWasm.UI.Html;

namespace Examples;

internal static class ArticlePage
{
    // What a markdown library or a CMS gives you. The default policy keeps what markdown produces: headings with ids,
    // lists, links, tables, code, quotes and images. The script, the event handler and the javascript: link are removed.
    private const string PostHtml = """
        <nav class="toc"><a href="#why">Why</a> · <a href="#how">How</a> · <a href="#safe">Is it safe?</a></nav>
        <h2 id="why">Why raw HTML?</h2>
        <p>Content often arrives as HTML: from a <strong>CMS</strong>, a <em>markdown</em> library, or an API.
        <img src="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAIAAACQkWg2AAAAJklEQVR4nGP4sMUGjjTyTsARLnGGQaiBGEXI4oNRwyAM1g8jMB4AqkWfEE/lLSIAAAAASUVORK5CYII=" width="32" height="32" alt="A small checkered square"></p>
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

    public static Node Build() =>
        Example.Page(
            "A blog post",
            "HTML from a CMS or a markdown library, inserted in place with Html.Raw and the default policy. The table of contents works too: under a <base href>, in-page #links stay on the page.",
            El("article", Class("post"), Html.Raw(PostHtml)),
            """
            // post.BodyHtml: from your CMS, or Markdig's Markdown.ToHtml(...)
            El("article", Class("post"),
                Html.Raw(post.BodyHtml))
            """);
}
