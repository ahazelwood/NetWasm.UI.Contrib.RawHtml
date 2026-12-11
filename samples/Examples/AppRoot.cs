using NetWasm.UI;
using static NetWasm.UI.Html;

namespace Examples;

public sealed class AppRoot : Component
{
    protected override Node Build() =>
        Div(Class("layout"),
            Header(
                H1("NetWasm.UI.Contrib.RawHtml"),
                Nav(
                    NavLink("/", "active", "Overview"),
                    NavLink("/article", "active", "Blog post"),
                    NavLink("/editor", "active", "Live preview"),
                    NavLink("/comments", "active", "User comments"),
                    NavLink("/policies", "active", "Policies"),
                    NavLink("/templates", "active", "Templates"),
                    NavLink("/trusted", "active", "Trusted HTML")),
                Div(Class("links"),
                    A(Href("https://github.com/ahazelwood/NetWasm.UI.Contrib.RawHtml"), "GitHub"), " · ",
                    A(Href("https://github.com/ahazelwood/NetWasm.UI.Contrib.RawHtml/blob/main/docs/raw-html.md"), "Docs"))),
            Main(Routes(
                NotFound,
                Route("/", HomePage.Build),
                Route("/article", ArticlePage.Build),
                Route("/editor", EditorPage.Build),
                Route("/comments", CommentsPage.Build),
                Route("/policies", PoliciesPage.Build),
                Route("/templates", () => new TemplatePage().Render()),
                Route("/trusted", TrustedPage.Build))));

    private static Node NotFound() => Section(H2("Not found"), P(Link("/", "Back to the overview")));
}

/// <summary>The parts every example page has: a title, what it shows, the live demo and its code.</summary>
internal static class Example
{
    public static Node Page(string title, string lead, Node demo, string code) =>
        Section(
            H2(title),
            P(Class("lead"), lead),
            Div(Class("demo"), H3("Demo"), demo),
            Div(Class("code"), H3("Code"), Pre(Code(code))));
}
