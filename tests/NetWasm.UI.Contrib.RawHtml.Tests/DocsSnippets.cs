using NetWasm.UI.Reactive;
using static NetWasm.UI.Html;

namespace NetWasm.UI.Contrib.RawHtml.Tests;

// The C# examples in docs/raw-html.md and README.md, so they keep compiling. Change both together.
internal static class DocsSnippets
{
    static readonly RawHtmlPolicy Docs = new(
        elements: ["p", "h2", "h3", "ul", "ol", "li", "a", "code", "pre", "kbd", "table", "tr", "th", "td"],
        attributes: ["href", "class"]);

    static Node[] All(string body, string title, string comment, string trusted)
    {
        var preview = new Signal<string>("");
        return
        [
            El("article", Class("post"), Html.Raw(body)),
            Div(Class("preview"), Html.Raw(() => preview.Value)),
            Main(H1(title), Html.RawFragment(body)),
            Div(Class("comment"), Html.Raw(comment, RawHtmlPolicy.Text)),
            Html.RawFragment(body, Docs),
            Html.RawFragment(() => preview.Value),
            Footer(Html.RawUnsafe(trusted)),
            Html.RawFragmentUnsafe(trusted),
        ];
    }
}
