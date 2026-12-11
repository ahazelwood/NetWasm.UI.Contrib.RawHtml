using NetWasm.UI;
using NetWasm.UI.Contrib.RawHtml;
using static NetWasm.UI.Html;

namespace RawHtmlSample;

// Trusted HTML through the unsafe forms, including mistakes that would break a page if written as a raw string.
internal static class RawUnsafe
{
    public static Node Page() => Section(
        Id("unsafe"),
        Div(Class("u-svg"), Html.InnerHtmlUnsafe("<svg width=\"10\" height=\"10\"><circle r=\"5\" cx=\"5\" cy=\"5\"/></svg>")),
        Div(Class("u-style"), Html.InnerHtmlUnsafe("<p style=\"color: red\">styled</p>")),
        Div(Class("u-comment"), Html.InnerHtmlUnsafe("<p>before</p><!-- never closed")),
        Div(Class("u-textarea"), Html.InnerHtmlUnsafe("<textarea>never closed")),
        Div(Class("u-title"), Html.InnerHtmlUnsafe("<title>never closed")),
        Div(Class("u-plaintext"), Html.InnerHtmlUnsafe("<plaintext><b>rest</b>")),
        Div(Class("u-script"), Html.InnerHtmlUnsafe("<p>s</p><script>window.__ranPrerendered = 1</script>")),
        Div(Class("u-script2"), Html.InnerHtmlUnsafe("<script><!--<script>window.__ranPrerendered = 2")),
        Div(Class("u-stray"), Html.InnerHtmlUnsafe("</div></section></main></body><p>stray</p>")),
        Div(Class("u-form"), Html.InnerHtmlUnsafe("<form><input name=\"q\"><button>Go</button>")),
        Div(Class("u-frag"), Html.RawUnsafe("<iframe src=\"about:blank\" title=\"embed\"></iframe><p>after embed</p>")),
        Div(Id("u-end"), "end marker"));
}
