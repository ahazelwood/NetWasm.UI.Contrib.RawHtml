using NetWasm.UI;
using NetWasm.UI.Contrib;
using static NetWasm.UI.Html;

namespace Examples;

internal static class TrustedPage
{
    // HTML your own build produced, such as an icon. Sanitizing would remove the SVG, which no policy can keep.
    private const string Logo = """
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64" role="img" aria-label="Logo">
          <rect width="64" height="64" rx="14" fill="#2a62c9"/><path d="M18 44V20h6l16 16V20h6v24h-6L24 28v16z" fill="#fff"/>
        </svg>
        """;

    public static Node Build() =>
        Example.Page(
            "Trusted HTML",
            "Html.RawUnsafe and Html.InnerHtmlUnsafe skip sanitizing. Use them only for HTML you fully trust, such as markup your own build produced; never for anything a user or an API sent. They take a plain string, not a function, and under Trusted Types need nwui-raw in the CSP.",
            Div(Class("logo"), Html.RawUnsafe(Logo), Html.Raw("<p>The same SVG sanitized: <em>(removed)</em></p>"), Div(Class("sanitized-logo"), Html.InnerHtml(Logo))),
            """
            // A constant from your own code, never user input:
            Div(Class("logo"), Html.RawUnsafe(LogoSvg))

            // CSP: trusted-types nwui nwui-sanitize nwui-raw
            """);
}
