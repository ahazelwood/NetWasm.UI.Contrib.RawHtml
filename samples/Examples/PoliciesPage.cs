using NetWasm.UI;
using NetWasm.UI.Contrib;
using static NetWasm.UI.Html;

namespace Examples;

internal static class PoliciesPage
{
    private const string Sample = """
        <h4 id="intro">Release notes</h4>
        <p><strong>Faster</strong> startup, see <a href="https://example.com/notes">the notes</a>.
        <abbr title="Trusted Types" data-tooltip="A browser API that guards innerHTML">TT</abbr> support.</p>
        <img src="https://images.example/screenshot.png" alt="A screenshot">
        """;

    // Policies are immutable: create the ones you use once.
    private static readonly RawHtmlPolicy Docs = RawHtmlPolicy.Default
        .With(elements: ["abbr"], attributes: ["data-tooltip"])
        .WithRemoteImages(false);

    private static Node Column(string title, RawHtmlPolicy policy) =>
        Div(Class("policy"),
            H3(title),
            Div(Class("rendered"), Html.InnerHtml(Sample, policy)),
            Pre(Class("output"), RawHtml.Sanitize(Sample, policy)));

    public static Node Build() =>
        Example.Page(
            "Policies",
            "A policy is an allowlist of elements and attributes, plus how links and images are adjusted. The same HTML with three policies (the screenshot is never requested where remote images are refused):",
            Div(Class("grid"),
                Column("RawHtmlPolicy.Text", RawHtmlPolicy.Text),
                Column("Docs (custom)", Docs),
                Column("RawHtmlPolicy.UserContent", RawHtmlPolicy.UserContent.WithRemoteImages(false))),
            """
            private static readonly RawHtmlPolicy Docs = RawHtmlPolicy.Default
                .With(elements: ["abbr"], attributes: ["data-tooltip"])
                .WithRemoteImages(false);

            Div(Html.InnerHtml(releaseNotes, Docs))

            // Also: .Without(elements: ["img"]), .WithExternalLinkRel("nofollow"), .WithLazyImages(),
            // and new RawHtmlPolicy(elements: [...], attributes: [...]) from scratch.
            """);
}
