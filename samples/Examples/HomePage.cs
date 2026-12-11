using NetWasm.UI;
using NetWasm.UI.Contrib;
using static NetWasm.UI.Html;

namespace Examples;

internal static class HomePage
{
    // Raw HTML with relative links: they resolve against <base href>, and a plain click goes through the router
    // instead of loading the app again.
    private const string Overview = """
        <p>Each page shows one way to put HTML on a page, sanitized in the browser, with the code that does it.</p>
        <ul>
          <li><a href="article">A blog post</a>: HTML from a CMS or a markdown library, in place with <code>Html.Raw</code>.</li>
          <li><a href="editor">Live preview</a>: HTML that changes, with <code>Html.InnerHtml(() =&gt; …)</code> and <code>RawHtml.Sanitize</code>.</li>
          <li><a href="comments">User comments</a>: <code>RawHtmlPolicy.UserContent</code>, in a component library with a unit test.</li>
          <li><a href="policies">Policies</a>: <code>Default</code>, <code>Text</code>, and your own with <code>With</code> and <code>Without</code>.</li>
          <li><a href="templates">Templates</a>: <code>@render(Html.Raw(…))</code> and <code>@attributes="Html.InnerHtml(…)"</code> in <code>.nwui</code> files.</li>
          <li><a href="trusted">Trusted HTML</a>: <code>Html.RawUnsafe</code> for HTML your own build produced.</li>
        </ul>
        <p>The links above are raw HTML too. A plain click on one goes through the app's router, like <code>Link</code>, so the app
        doesn't load again; a Ctrl-click still opens a new tab.</p>
        """;

    public static Node Build() =>
        Example.Page(
            "Raw HTML in NetWasm.UI",
            "NetWasm.UI.Contrib.RawHtml shows HTML from strings: sanitized by default, with the browser's own sanitizer where it has one.",
            Div(Class("overview"), Html.Raw(Overview)),
            """
            using NetWasm.UI.Contrib;

            // In place, where it's written:
            Div(Class("overview"), Html.Raw(overviewHtml))
            """);
}
