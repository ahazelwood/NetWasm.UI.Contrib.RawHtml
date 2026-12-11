using NetWasm.UI;
using NetWasm.UI.Contrib.RawHtml;
using NetWasm.UI.Routing;
using static NetWasm.UI.Html;

namespace RawHtmlSample;

// Every form of the package on a few routes, used by the E2E tests in tests/e2e.
public sealed class AppRoot : Component
{
    protected override Node Build() =>
        Main(
            Header(
                H1("NetWasm.UI.Contrib.RawHtml"),
                Nav(
                    NavLink("/", "active", "Home"),
                    NavLink("/rawtree", "active", "Tree"),
                    NavLink("/rawtemplate", "active", "Template"),
                    NavLink("/rawcorpus", "active", "Corpus"),
                    NavLink("/rawunsafe", "active", "Unsafe"),
                    NavLink("/other", "active", "Other"))),
            Routes(
                NotFound,
                Route("/", Home),
                Route("/rawtree", RawTree),
                Route("/rawtemplate", () => new RawPage().Render()),
                Route("/rawcorpus", RawCorpus.Page),
                Route("/rawunsafe", RawUnsafe.Page),
                Route("/other", () => Section(P("A page without raw HTML.")))));

    private static Node Home() =>
        Section(
            P("Raw HTML, sanitized by default, as element content and as a whole tree in place."),
            Div(Class("raw-static"), Html.InnerHtml("<p><b>Raw</b> <a href=\"/other\">html</a><img src=x onerror=alert(1)></p>")),
            Div(Class("raw-reactive"), Html.InnerHtml(() => "<b>" + Router.Current!.Path.Value + "</b>")),
            Div(Class("raw-unsafe"), Html.InnerHtmlUnsafe("<i>trusted</i>")),
            Div(Class("raw-refused"), "own child", Html.InnerHtml("<b>should not replace</b>")));

    // A whole tree from code-behind, with no element around it: the route page is the fragment itself.
    private static Node RawTree() => Html.Raw(
        "<header id=\"rt-header\"><h2>Rendered tree</h2></header>" +
        "<article id=\"rt-article\"><p>Para <a href=\"javascript:alert(1)\">bad link</a></p><ul><li>one</li><li>two</li></ul></article>" +
        "<footer id=\"rt-footer\">footer<script>alert(1)</script></footer>");

    private static Node NotFound() =>
        Section(
            H2("404"),
            P("No route matches ", Code(Text(() => Router.Current!.PathName)), "."),
            Link("/", "Back home"));
}
