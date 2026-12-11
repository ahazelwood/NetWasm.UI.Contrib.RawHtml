using NetWasm.UI;
using NetWasm.UI.Contrib;
using NetWasm.UI.Reactive;
using static NetWasm.UI.Html;

namespace Examples;

internal static class EditorPage
{
    private const string Starter = """
        <h3>Try it</h3>
        <p>Edit this HTML. <b>Bold</b>, <a href="https://example.com">links</a> and lists are kept:</p>
        <ul><li>one</li><li>two</li></ul>
        <p>These are removed: <img src="x" onerror="alert(1)"> <script>alert(2)</script> <a href="javascript:alert(3)">this link's URL</a>.</p>
        """;

    public static Node Build()
    {
        var source = new Signal<string>(Starter);
        return Example.Page(
            "Live preview",
            "HTML that changes: Html.InnerHtml with a function sanitizes it again whenever it changes. RawHtml.Sanitize gives you the sanitized HTML as a string.",
            Div(Class("grid"),
                Label(Class("source"), Strong("HTML"), Textarea(Attr("rows", "14"), Attr("spellcheck", "false"), Spread(Bind(source)))),
                Div(Strong("Preview"), Div(Class("preview"), Html.InnerHtml(() => source.Value))),
                Div(Strong("What the sanitizer kept"), Pre(Class("output"), Text(() => RawHtml.Sanitize(source.Value))))),
            """
            var source = new Signal<string>(starter);

            Textarea(Spread(Bind(source))),
            Div(Class("preview"), Html.InnerHtml(() => source.Value)),
            Pre(Text(() => RawHtml.Sanitize(source.Value)))
            """);
    }
}
