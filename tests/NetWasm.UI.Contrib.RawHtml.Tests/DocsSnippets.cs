using NetWasm.UI.Reactive;
using static NetWasm.UI.Html;

namespace NetWasm.UI.Contrib.Tests;

// The C# examples in docs/raw-html.md and README.md, so they keep compiling. Change both together.
internal static class DocsSnippets
{
    static readonly RawHtmlPolicy Docs = new(
        elements: ["p", "h2", "h3", "ul", "ol", "li", "a", "code", "pre", "kbd", "table", "tr", "th", "td"],
        attributes: ["href", "class"]);

    static readonly RawHtmlPolicy Docs2 = RawHtmlPolicy.Default
        .With(elements: ["abbr", "kbd"], attributes: ["data-tooltip"])
        .Without(elements: ["img"]);

    static readonly RawHtmlPolicy Newsletter = RawHtmlPolicy.Default.WithRemoteImages(false);

    static Node[] All(string body, string title, string comment, string trusted)
    {
        var preview = new Signal<string>("");
        return
        [
            // docs/raw-html.md
            Main(H1(title), Html.Raw(body)),
            Div(Class("preview"), Html.Raw(() => preview.Value)),
            El("article", Class("post"), Html.InnerHtml(body)),
            Div(Html.InnerHtml(() => preview.Value)),
            Div(Class("comment"), Html.Raw(comment, RawHtmlPolicy.Text)),
            Html.Raw(body, Docs),
            Html.Raw(body, Docs2),
            Html.Raw(body, Newsletter),
            Div(Class("comment-body"), Html.InnerHtml(comment, RawHtmlPolicy.UserContent)),
            Pre(Text(() => RawHtml.Sanitize(preview.Value))),
            Footer(Html.RawUnsafe(trusted)),
            Div(Class("legal"), Html.InnerHtmlUnsafe(trusted)),
            // README.md
            Div(Html.Raw(comment, RawHtmlPolicy.UserContent)),
        ];
    }
}
