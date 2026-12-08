using NetWasm.UI;
using NetWasm.UI.Contrib.RawHtml;
using static NetWasm.UI.Html;

namespace RawHtmlSample;

// Trusted HTML through the unsafe forms, including mistakes that would break a page if written as a raw string.
internal static class RawUnsafe
{
    public static Node Page() => Section(
        Id("unsafe"),
        Div(Class("u-svg"), Html.RawUnsafe("<svg width=\"10\" height=\"10\"><circle r=\"5\" cx=\"5\" cy=\"5\"/></svg>")),
        Div(Class("u-style"), Html.RawUnsafe("<p style=\"color: red\">styled</p>")),
        Div(Class("u-comment"), Html.RawUnsafe("<p>before</p><!-- never closed")),
        Div(Class("u-textarea"), Html.RawUnsafe("<textarea>never closed")),
        Div(Class("u-title"), Html.RawUnsafe("<title>never closed")),
        Div(Class("u-plaintext"), Html.RawUnsafe("<plaintext><b>rest</b>")),
        Div(Class("u-script"), Html.RawUnsafe("<p>s</p><script>window.__ranPrerendered = 1</script>")),
        Div(Class("u-script2"), Html.RawUnsafe("<script><!--<script>window.__ranPrerendered = 2")),
        Div(Class("u-stray"), Html.RawUnsafe("</div></section></main></body><p>stray</p>")),
        Div(Class("u-form"), Html.RawUnsafe("<form><input name=\"q\"><button>Go</button>")),
        Div(Class("u-frag"), Html.RawFragmentUnsafe("<iframe src=\"about:blank\" title=\"embed\"></iframe><p>after embed</p>")),
        Div(Id("u-end"), "end marker"));
}
