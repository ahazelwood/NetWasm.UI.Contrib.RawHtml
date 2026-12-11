using NetWasm.UI.Routing;
using NetWasm.UI.Testing;
using static NetWasm.UI.Html;

namespace NetWasm.UI.Contrib.Tests;

/// <summary>In-app links (what the binding tells the browser module) and RawHtml.Sanitize.</summary>
public sealed class FeatureTests : IDisposable
{
    private readonly FakeRawHtmlHost host = new();

    public FeatureTests() => RawHtmlHost.Current = host;

    public void Dispose()
    {
        RawHtmlHost.Current = NullRawHtmlHost.Instance;
        RawHtml.InAppLinks = true;
        Router.Reset();
    }

    [Fact]
    public void With_a_router_links_are_routed_under_its_base_path()
    {
        // TestRenderer resets the router when it starts: install it while building.
        using var r = TestRenderer.Render(new Lambda(() =>
        {
            Router.Install(new MemoryHistory("/app/"), "/app");
            return Div(Html.Raw("<a href=\"/app/x\">x</a>"));
        }));

        Assert.Equal(["True /app"], host.Links);
    }

    [Fact]
    public void Without_a_router_links_are_left_to_the_browser()
    {
        using var r = TestRenderer.Render(new Lambda(() => Div(Html.InnerHtml("<a href=\"/x\">x</a>"))));

        Assert.Equal(["False "], host.Links);
    }

    [Fact]
    public void InAppLinks_false_turns_routing_off()
    {
        RawHtml.InAppLinks = false;
        using var r = TestRenderer.Render(new Lambda(() =>
        {
            Router.Install(new MemoryHistory());
            return Div(Html.Raw("<a href=\"/x\">x</a>"));
        }));

        Assert.Equal(["False "], host.Links);
    }

    [Fact]
    public void Links_are_not_configured_while_prerendering()
    {
        host.IsPrerendering = true;
        using var r = TestRenderer.Render(new Lambda(() =>
        {
            Router.Install(new MemoryHistory());
            return Div(Html.Raw("<a href=\"/x\">x</a>"));
        }));

        Assert.Empty(host.Links);
    }

    [Fact]
    public void Sanitize_uses_the_policy_given_or_Default()
    {
        Assert.Equal("sanitized:<b>x</b>", RawHtml.Sanitize("<b>x</b>"));
        Assert.Same(RawHtmlPolicy.Default, host.Policy[-1]);
        RawHtml.Sanitize("<b>y</b>", RawHtmlPolicy.UserContent);
        Assert.Same(RawHtmlPolicy.UserContent, host.Policy[-1]);
    }

    [Fact]
    public void Sanitize_returns_nothing_while_prerendering()
    {
        host.IsPrerendering = true;
        Assert.Equal("", RawHtml.Sanitize("<b>x</b>"));
        Assert.Empty(host.Calls);
    }

    [Fact]
    public void Sanitize_returns_nothing_without_a_browser()
    {
        RawHtmlHost.Current = NullRawHtmlHost.Instance;
        Assert.Equal("", RawHtml.Sanitize("<b>x</b>"));
    }
}

public class PolicyBuilderTests
{
    [Fact]
    public void With_adds_lowercase_names_once()
    {
        var p = RawHtmlPolicy.Text.With(elements: ["A", "p", "kbd"], attributes: ["HREF", "lang"]);

        Assert.Contains("a", p.Elements);
        Assert.Contains("kbd", p.Elements);
        Assert.Single(p.Elements, e => e == "p");
        Assert.Contains("href", p.Attributes);
        Assert.Single(p.Attributes, a => a == "lang");
    }

    [Fact]
    public void Without_removes_names_in_any_case()
    {
        var p = RawHtmlPolicy.Default.Without(elements: ["IMG", "table"], attributes: ["ID"]);

        Assert.DoesNotContain("img", p.Elements);
        Assert.DoesNotContain("table", p.Elements);
        Assert.DoesNotContain("id", p.Attributes);
        Assert.Contains("href", p.Attributes);
    }

    [Fact]
    public void Policies_are_immutable()
    {
        var before = RawHtmlPolicy.Default.Attributes.Length;
        _ = RawHtmlPolicy.Default.With(attributes: ["data-x"]).Without(attributes: ["href"]).WithLazyImages();

        Assert.Equal(before, RawHtmlPolicy.Default.Attributes.Length);
        Assert.False(RawHtmlPolicy.Default.LazyImages);
        Assert.Same(RawHtmlPolicy.Default, RawHtmlPolicy.Default.With());
    }

    [Fact]
    public void Settings_carry_over_to_copies()
    {
        var p = RawHtmlPolicy.Text.WithExternalLinkRel("nofollow").WithLazyImages().WithRemoteImages(false)
            .With(elements: ["a"]).Without(attributes: ["dir"]);

        Assert.Equal("nofollow", p.ExternalLinkRel);
        Assert.True(p.LazyImages);
        Assert.False(p.RemoteImages);
    }

    [Fact]
    public void Defaults_leave_links_and_images_alone()
    {
        foreach (var p in new[] { RawHtmlPolicy.Default, RawHtmlPolicy.Text, new RawHtmlPolicy(["p"], []) })
        {
            Assert.Null(p.ExternalLinkRel);
            Assert.False(p.LazyImages);
            Assert.True(p.RemoteImages);
        }
    }

    [Fact]
    public void UserContent_is_Default_without_id_with_link_rel_and_lazy_images()
    {
        var p = RawHtmlPolicy.UserContent;

        Assert.DoesNotContain("id", p.Attributes);
        Assert.Equal(RawHtmlPolicy.Default.Elements, p.Elements);
        Assert.Equal("nofollow ugc noopener", p.ExternalLinkRel);
        Assert.True(p.LazyImages);
        Assert.True(p.RemoteImages);
    }
}
