using NetWasm.UI.Reactive;
using NetWasm.UI.Testing;
using static NetWasm.UI.Html;

namespace NetWasm.UI.Contrib.RawHtml.Tests;

// RawHtmlHost.Current is static: no parallel runs in this assembly (see AssemblyInfo.cs).
public sealed class RawHtmlTests : IDisposable
{
    private readonly FakeRawHtmlHost host = new();

    public RawHtmlTests() => RawHtmlHost.Current = host;

    public void Dispose() => RawHtmlHost.Current = NullRawHtmlHost.Instance;

    [Fact]
    public void InnerHtml_sets_the_element_content_once_mounted_with_the_default_policy()
    {
        Element? div = null;
        using var r = TestRenderer.Render(new Lambda(() => div = Div(Html.InnerHtml("<b>hi</b>"))));

        Assert.Equal([$"set {div!.Id} <b>hi</b>"], host.Calls);
        Assert.Same(RawHtmlPolicy.Default, host.Policy[div.Id]);
    }

    [Fact]
    public void The_policy_given_is_the_one_used()
    {
        var custom = new RawHtmlPolicy(["p", "em"], ["lang"]);
        Element? a = null, b = null;
        using var r = TestRenderer.Render(new Lambda(() => Div(
            a = Div(Html.InnerHtml("<p>a</p>", RawHtmlPolicy.Text)),
            b = Div(Html.InnerHtml(() => "<p>b</p>", custom)))));

        Assert.Same(RawHtmlPolicy.Text, host.Policy[a!.Id]);
        Assert.Same(custom, host.Policy[b!.Id]);
    }

    [Fact]
    public void Reactive_content_is_replaced_when_the_signal_changes()
    {
        var body = new Signal<string>("<i>one</i>");
        Element? div = null;
        using var r = TestRenderer.Render(new Lambda(() => div = Div(Html.InnerHtml(() => body.Value))));

        body.Value = "<i>two</i>";

        Assert.Equal([$"set {div!.Id} <i>one</i>", $"set {div.Id} <i>two</i>"], host.Calls);
    }

    [Fact]
    public void Static_content_is_set_once()
    {
        var unrelated = new Signal<int>(0);
        Element? div = null;
        using var r = TestRenderer.Render(new Lambda(() => div = Div(Html.InnerHtml("<b>x</b>"), Text(() => unrelated.Value.ToString()))));

        unrelated.Value = 1;

        Assert.Single(host.Calls);
    }

    [Fact]
    public void InnerHtmlUnsafe_skips_the_sanitizer()
    {
        Element? div = null;
        using var r = TestRenderer.Render(new Lambda(() => div = Div(Html.InnerHtmlUnsafe("<i>trusted</i>"))));

        Assert.Equal([$"set-unsafe {div!.Id} <i>trusted</i>"], host.Calls);
    }

    [Fact]
    public void A_fragment_goes_before_its_anchor_and_is_cleared_when_its_scope_ends()
    {
        var shown = new Signal<bool>(true);
        var html = new Signal<string>("<p>tree</p>");
        using var r = TestRenderer.Render(new Lambda(() => Div(When(() => shown.Value, () => Html.Raw(() => html.Value)))));

        Assert.Single(host.Calls);
        Assert.StartsWith("fragment ", host.Calls[0]);
        var anchor = host.Html.Keys.Single();

        shown.Value = false;

        Assert.Equal($"clear {anchor}", host.Calls[^1]);
        Assert.Contains(anchor, host.Released);

        // Cleaned up: later changes no longer write.
        var count = host.Calls.Count;
        html.Value = "<p>late</p>";
        Assert.Equal(count, host.Calls.Count);
    }

    [Fact]
    public void Element_content_is_released_but_not_cleared_when_its_scope_ends()
    {
        var shown = new Signal<bool>(true);
        Element? div = null;
        using var r = TestRenderer.Render(new Lambda(() => Div(When(() => shown.Value, () => div = Div(Html.InnerHtml("<b>x</b>"))))));

        shown.Value = false;

        Assert.DoesNotContain(host.Calls, c => c.StartsWith("clear"));
        Assert.Contains(div!.Id, host.Released);
    }

    [Fact]
    public void Raw_inserts_in_place_with_the_policy_given()
    {
        using var r = TestRenderer.Render(new Lambda(() => Div(P("before"), Html.Raw("<p>x</p>", RawHtmlPolicy.Text))));

        var call = Assert.Single(host.Calls);
        Assert.Matches(@"^fragment \d+ <p>x</p>$", call);
        Assert.Same(RawHtmlPolicy.Text, host.Policy.Values.Single());
    }

    [Fact]
    public void RawUnsafe_is_an_unsafe_fragment()
    {
        using var r = TestRenderer.Render(new Lambda(() => Div(Html.RawUnsafe("<i>t</i>"))));

        Assert.Single(host.Calls);
        Assert.StartsWith("fragment-unsafe ", host.Calls[0]);
    }

    [Fact]
    public void Nothing_is_written_to_a_node_the_browser_does_not_have()
    {
        var body = new Signal<string>("a");
        Element? div = null;
        using var r = TestRenderer.Render(new Lambda(() =>
        {
            div = Div(Html.InnerHtml(() => body.Value));
            host.Missing.Add(div.Id);
            return div;
        }));

        body.Value = "b";

        Assert.Empty(host.Calls);
    }

    [Fact]
    public void While_prerendering_the_html_goes_to_the_prerender_hook()
    {
        host.IsPrerendering = true;
        Element? div = null;
        using var r = TestRenderer.Render(new Lambda(() => Div(
            div = Div(Html.InnerHtml("<b>a</b>", RawHtmlPolicy.Text)),
            Html.RawUnsafe("<i>b</i>"))));

        Assert.Equal(2, host.Calls.Count);
        Assert.Equal($"prerender {div!.Id} <b>a</b> fragment=False unsafe=False policy=text", host.Calls[0]);
        Assert.Matches(@"^prerender \d+ <i>b</i> fragment=True unsafe=True policy=default$", host.Calls[1]);
        Assert.DoesNotContain(host.Calls, c => c.StartsWith("set") || c.StartsWith("fragment"));
    }

    [Fact]
    public void Works_with_attributes_splatting()
    {
        // The template form: <section @attributes="Html.InnerHtml(Body)"></section>
        Content[] attributes = Html.InnerHtml("<p>body</p>");
        Element? article = null;
        using var r = TestRenderer.Render(new Lambda(() => article = Section(Splat(attributes))));

        Assert.Equal([$"set {article!.Id} <p>body</p>"], host.Calls);
    }

    [Fact]
    public void Without_a_browser_nothing_is_written()
    {
        RawHtmlHost.Current = NullRawHtmlHost.Instance;
        using var r = TestRenderer.Render(new Lambda(() => Div(Class("box"), Html.InnerHtml("<b>x</b>"))));

        Assert.Equal("", r.Find(".box").Html.Replace("<div class=\"box\">", "").Replace("</div>", ""));
    }
}

public class NullRawHtmlHostTests
{
    [Fact]
    public void Writes_nothing_and_never_throws()
    {
        var host = NullRawHtmlHost.Instance;
        Assert.False(host.IsPrerendering);
        Assert.Null(host.Node(1));
        host.SetHtml(new object(), "<b>x</b>", RawHtmlPolicy.Default, fragment: false);
        host.SetHtmlUnsafe(new object(), "<b>x</b>", fragment: true);
        host.Clear(new object());
        host.Release(new object());
        host.Prerender(1, "<b>x</b>", RawHtmlPolicy.Default, fragment: false, @unsafe: false);
    }
}

public class RawHtmlPolicyTests
{
    public static TheoryData<string> Dangerous => ["script", "style", "iframe", "object", "embed", "form", "input", "button", "svg", "math", "template", "link", "meta", "base", "noscript"];

    [Theory]
    [MemberData(nameof(Dangerous))]
    public void The_built_in_policies_leave_out_dangerous_elements(string tag)
    {
        Assert.DoesNotContain(tag, RawHtmlPolicy.Default.Elements);
        Assert.DoesNotContain(tag, RawHtmlPolicy.Text.Elements);
    }

    [Fact]
    public void The_built_in_policies_allow_no_handlers_or_styles()
    {
        foreach (var policy in new[] { RawHtmlPolicy.Default, RawHtmlPolicy.Text })
        {
            Assert.DoesNotContain(policy.Attributes, a => a.StartsWith("on", StringComparison.OrdinalIgnoreCase));
            Assert.DoesNotContain("style", policy.Attributes);
            Assert.DoesNotContain("srcdoc", policy.Attributes);
        }
    }

    [Fact]
    public void Text_is_narrower_than_Default()
    {
        Assert.Subset(RawHtmlPolicy.Default.Elements.ToHashSet(), RawHtmlPolicy.Text.Elements.ToHashSet());
        Assert.DoesNotContain("a", RawHtmlPolicy.Text.Elements);
        Assert.DoesNotContain("img", RawHtmlPolicy.Text.Elements);
        Assert.DoesNotContain("href", RawHtmlPolicy.Text.Attributes);
    }
}
