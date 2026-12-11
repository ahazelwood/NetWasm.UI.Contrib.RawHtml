using System;
using Examples.Code;
using Examples.Demos;
using NetWasm.UI;
using NetWasm.UI.Routing;
using static NetWasm.UI.Html;

namespace Examples;

/// <summary>The site shell: header, the examples (an overview and one page per demo) and footer.</summary>
public sealed class AppRoot : Component
{
    public const string Repo = "https://github.com/ahazelwood/NetWasm.UI.Contrib.RawHtml";
    public const string Docs = Repo + "/blob/main/docs/raw-html.md";
    public const string NuGet = "https://www.nuget.org/packages/NwUi.Contrib.RawHtml";

    private sealed class Example(string slug, string title, string blurb, string[] files, Func<Node> render)
    {
        public string Slug { get; } = slug;
        public string Title { get; } = title;
        public string Blurb { get; } = blurb;
        public string[] Files { get; } = files;
        public Func<Node> Render { get; } = render;
    }

    private static readonly Example[] All =
    [
        new("article", "Blog post",
            "HTML from a CMS or a markdown library, in place with @render(Html.Raw(...)) and the default policy: headings, lists, tables and code stay; the script, the event handler and the javascript: link don't.",
            ["ArticleDemo.nwui"], () => new ArticleDemo().Render()),
        new("preview", "Live preview",
            "Html.InnerHtml with a function sanitizes again whenever the HTML changes. RawHtml.Sanitize returns what was kept, as a string.",
            ["PreviewDemo.nwui"], () => new PreviewDemo().Render()),
        new("comments", "User comments",
            "RawHtmlPolicy.UserContent for HTML from users: no ids, rel=\"nofollow ugc noopener\" on links to other sites, lazy images. CommentCard lives in a netstandard2.1 component library with its own unit test.",
            ["CommentsDemo.nwui", "CommentCard.cs"], () => new CommentsDemo().Render()),
        new("policies", "Policies",
            "The same HTML through three policies: RawHtmlPolicy.Text, a custom one built with With and WithRemoteImages(false), and UserContent. A refused image is never requested.",
            ["PoliciesDemo.cs"], () => new PoliciesDemo().Render()),
        new("links", "In-app links",
            "A plain click on a link inside raw HTML goes through the router, like Link, so the app doesn't load again. Ctrl-click still opens a new tab.",
            ["LinksDemo.nwui"], () => new LinksDemo().Render()),
        new("trusted", "Trusted HTML",
            "Html.RawUnsafe skips sanitizing, for markup your own build produced, such as an SVG icon no policy can keep. It takes a plain string, and under Trusted Types needs nwui-raw in the CSP.",
            ["TrustedDemo.nwui"], () => new TrustedDemo().Render()),
    ];

    protected override Node Build()
    {
        var routes = new Route[All.Length + 1];
        routes[0] = Route("/", Overview);
        for (var i = 0; i < All.Length; i++)
        {
            var example = All[i];
            routes[i + 1] = Route("/" + example.Slug, () => Show(example));
        }

        return Div(
            Class("shell"),
            Header(
                Class("site-header"),
                Div(
                    Class("container header-inner"),
                    Link("/", Class("brand"), Span(Class("brand-mark"), "N"), Span("NwUi.Contrib", Span(Class("brand-dot"), ".RawHtml"))),
                    Nav(
                        Class("site-nav"),
                        Attr("aria-label", "Main"),
                        Link("/", Class("active"), "Examples"),
                        External(Docs, "Docs"),
                        External(NuGet, "NuGet"),
                        External(Repo, "GitHub ", Span(Class("version"), "v" + SiteInfo.Version))))),
            Main(
                Class("site-main container page examples"),
                El(
                    "aside",
                    Class("examples-nav"),
                    P(Class("eyebrow"), "Examples"),
                    Nav(
                        Attr("aria-label", "Examples"),
                        Link("/", Class(() => Router.Current!.IsActive("/", exact: true) ? "active" : null), "Overview"),
                        Spread(NavItems()))),
                Div(Class("examples-main"), Routes(NotFound, routes))),
            Footer(
                Class("site-footer"),
                Div(
                    Class("container footer-inner"),
                    P("This site is a NetWasm.UI app using the package. ", External(Repo + "/tree/main/samples/Examples", "View its source"), "."),
                    P(
                        Class("footer-links"),
                        External(Repo, "GitHub"),
                        External(NuGet, "NuGet"),
                        External(Docs, "Docs"),
                        External(Repo + "/blob/main/CHANGELOG.md", "Changelog"),
                        External(Repo + "/blob/main/docs/ai-assistants.md", "AI assistants"),
                        A(Href("llms.txt"), "llms.txt"),
                        External("https://matengo.github.io/NetWasm.UI/", "NetWasm.UI"),
                        Span("MIT licensed")))));
    }

    /// <summary>A link that leaves the site (the router ignores it) and opens in a new tab.</summary>
    private static Element External(string href, params Content[] content) =>
        A(Href(href), Attr("target", "_blank"), Attr("rel", "noopener"), Spread(content));

    private static void SetTitle(string title) =>
        SiteJs.SetTitle(title.Length == 0 ? "NwUi.Contrib.RawHtml – sanitized raw HTML for NetWasm.UI" : title + " – NwUi.Contrib.RawHtml");

    private static Content[] NavItems()
    {
        var items = new Content[All.Length];
        for (var i = 0; i < All.Length; i++)
        {
            items[i] = NavLink("/" + All[i].Slug, "active", All[i].Title);
        }

        return items;
    }

    private static Node Overview()
    {
        SetTitle("");
        var cards = new Content[All.Length];
        for (var i = 0; i < All.Length; i++)
        {
            var example = All[i];
            cards[i] = Link("/" + example.Slug, Class("example-card"), H3(example.Title), P(example.Blurb), Span(Class("feature-more"), "Try it →"));
        }

        return Div(
            Class("overview"),
            P(Class("eyebrow"), "Live examples"),
            H1("Raw HTML in NetWasm.UI, ", Span(Class("grad"), "sanitized.")),
            P(Class("lead"), "Every example below runs in your browser, in this site's Wasm. The source shown next to it is the actual file."),
            Div(
                Class("quick-start"),
                new CodeBlock { Source = "dotnet add package NwUi.Contrib.RawHtml", Lang = "sh", Caption = "Install" }.Render(),
                new CodeBlock { Source = QuickStart, Lang = "cs", Caption = "Use" }.Render()),
            Div(Class("example-grid"), Spread(cards)));
    }

    private const string QuickStart = """
        using NetWasm.UI.Contrib;

        El("article", Html.Raw(post.BodyHtml))                       // in place, sanitized
        Div(Class("bio"), Html.InnerHtml(user.BioHtml, RawHtmlPolicy.UserContent))
        """;

    private static Node Show(Example example)
    {
        SetTitle(example.Title + " example");
        var sources = new Content[example.Files.Length];
        for (var i = 0; i < example.Files.Length; i++)
        {
            var file = example.Files[i];
            var lang = file.EndsWith(".nwui", StringComparison.Ordinal) ? "nwui" : "cs";
            sources[i] = new SourceView { Path = "source/" + file + ".txt", Lang = lang, Caption = file }.Render();
        }

        return Div(
            Class("example"),
            Attr("data-example", example.Slug),
            P(Class("eyebrow"), "Example"),
            H1(example.Title),
            P(Class("lead"), example.Blurb),
            Div(
                Class("example-split"),
                Div(Class("live"), Div(Class("live-label"), Span(Class("pulse")), "Live"), Div(Class("live-body"), example.Render())),
                Div(Class("sources"), Spread(sources))));
    }

    private static Node NotFound()
    {
        SetTitle("Not found");
        return Div(Class("not-found"), H1("404"), P("Nothing lives at ", Html.Code(Text(() => Router.Current!.PathName)), "."), P(Link("/", "See all examples")));
    }
}
