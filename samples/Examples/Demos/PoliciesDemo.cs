using NetWasm.UI;
using NetWasm.UI.Contrib;
using static NetWasm.UI.Html;

namespace Examples.Demos;

/// <summary>The same HTML through three policies, each followed by the HTML it kept.</summary>
public sealed class PoliciesDemo : Component
{
    // Policies are immutable: create the ones you use once.
    private static readonly RawHtmlPolicy ReleaseNotes = RawHtmlPolicy.Default
        .With(elements: ["abbr"], attributes: ["data-tooltip"])
        .WithRemoteImages(false);

    private static readonly RawHtmlPolicy Comments = RawHtmlPolicy.UserContent.WithRemoteImages(false);

    protected override Node Build() =>
        Div(
            Class("policies-demo"),
            Column("RawHtmlPolicy.Text", RawHtmlPolicy.Text),
            Column("ReleaseNotes", ReleaseNotes),
            Column("Comments", Comments));

    private static Node Column(string name, RawHtmlPolicy policy) =>
        Section(
            Class("policy"),
            H3(Html.Code(name)),
            Div(Class("prose rendered"), Html.InnerHtml(Samples.ReleaseNotes, policy)),
            Pre(Class("output"), RawHtml.Sanitize(Samples.ReleaseNotes, policy)));
}
