using System;
using NetWasm.UI.Dom;
using NetWasm.UI.Reactive;

namespace NetWasm.UI.Contrib;

/// <summary>
/// What sanitized HTML may keep: an allowlist of elements and attributes, plus how links and images are adjusted.
/// Policies are immutable; <see cref="With"/>, <see cref="Without"/> and the <c>With…</c> methods return new ones.
/// Create the ones you use once (a static field): the browser keeps a copy of each policy it's given.
/// </summary>
public sealed class RawHtmlPolicy
{
    public RawHtmlPolicy(string[] elements, string[] attributes)
        : this(elements, attributes, externalLinkRel: null, lazyImages: false, remoteImages: true)
    {
    }

    private RawHtmlPolicy(string[] elements, string[] attributes, string? externalLinkRel, bool lazyImages, bool remoteImages)
    {
        Elements = elements;
        Attributes = attributes;
        ExternalLinkRel = externalLinkRel;
        LazyImages = lazyImages;
        RemoteImages = remoteImages;
    }

    public string[] Elements { get; }

    public string[] Attributes { get; }

    /// <summary>The <c>rel</c> given to links to other sites, such as <c>"nofollow ugc noopener"</c>; null leaves them as they are.</summary>
    public string? ExternalLinkRel { get; }

    /// <summary>Whether images get <c>loading="lazy"</c>.</summary>
    public bool LazyImages { get; }

    /// <summary>Whether images may come from other sites. When false, only same-site and <c>data:image</c> sources are kept.</summary>
    public bool RemoteImages { get; }

    /// <summary>Markdown output: text, headings, lists, links, images, tables, code.</summary>
    public static RawHtmlPolicy Default { get; } = new(
        ["p", "br", "hr", "h1", "h2", "h3", "h4", "h5", "h6", "b", "strong", "i", "em", "u", "s", "del", "ins", "sub", "sup",
         "mark", "small", "code", "pre", "kbd", "blockquote", "ul", "ol", "li", "dl", "dt", "dd", "a", "img", "table",
         "thead", "tbody", "tfoot", "tr", "th", "td", "caption", "span", "div", "figure", "figcaption", "details", "summary",
         "section", "article", "header", "footer", "nav", "aside"],
        ["href", "src", "alt", "title", "class", "id", "colspan", "rowspan", "start", "reversed", "lang", "dir", "width",
         "height", "open"]);

    /// <summary>Formatting only: no links, images or tables.</summary>
    public static RawHtmlPolicy Text { get; } = new(
        ["p", "br", "b", "strong", "i", "em", "u", "s", "code", "pre", "blockquote", "ul", "ol", "li"],
        ["lang", "dir"]);

    /// <summary>
    /// For HTML from users (comments, posts): <see cref="Default"/> without <c>id</c> (no DOM clobbering), links to
    /// other sites get <c>rel="nofollow ugc noopener"</c>, and images load lazily.
    /// </summary>
    public static RawHtmlPolicy UserContent { get; } = Default.Without(attributes: ["id"])
        .WithExternalLinkRel("nofollow ugc noopener")
        .WithLazyImages();

    /// <summary>A copy that also keeps these elements and attributes.</summary>
    public RawHtmlPolicy With(string[]? elements = null, string[]? attributes = null) =>
        Copy(Union(Elements, elements), Union(Attributes, attributes));

    /// <summary>A copy that no longer keeps these elements and attributes.</summary>
    public RawHtmlPolicy Without(string[]? elements = null, string[]? attributes = null) =>
        Copy(Except(Elements, elements), Except(Attributes, attributes));

    /// <summary>A copy that gives links to other sites this <c>rel</c> (null: leave them as they are).</summary>
    public RawHtmlPolicy WithExternalLinkRel(string? rel) => new(Elements, Attributes, rel, LazyImages, RemoteImages);

    /// <summary>A copy whose images get <c>loading="lazy"</c> (or not).</summary>
    public RawHtmlPolicy WithLazyImages(bool lazy = true) => new(Elements, Attributes, ExternalLinkRel, lazy, RemoteImages);

    /// <summary>A copy that keeps (or removes) image sources from other sites.</summary>
    public RawHtmlPolicy WithRemoteImages(bool allowed) => new(Elements, Attributes, ExternalLinkRel, LazyImages, allowed);

    // Unchanged lists give back this policy: each policy instance is defined in the browser once.
    private RawHtmlPolicy Copy(string[] elements, string[] attributes) =>
        ReferenceEquals(elements, Elements) && ReferenceEquals(attributes, Attributes)
            ? this
            : new(elements, attributes, ExternalLinkRel, LazyImages, RemoteImages);

    private static string[] Union(string[] current, string[]? more)
    {
        if (more is null || more.Length == 0) return current;
        var result = new System.Collections.Generic.List<string>(current);
        foreach (var name in more)
        {
            var lower = name.ToLowerInvariant();
            if (!result.Contains(lower)) result.Add(lower);
        }

        return result.ToArray();
    }

    private static string[] Except(string[] current, string[]? less)
    {
        if (less is null || less.Length == 0) return current;
        var result = new System.Collections.Generic.List<string>(current.Length);
        foreach (var name in current)
        {
            if (Array.FindIndex(less, l => string.Equals(l, name, StringComparison.OrdinalIgnoreCase)) < 0) result.Add(name);
        }

        return result.ToArray();
    }
}

/// <summary>Settings and helpers for raw HTML.</summary>
public static class RawHtml
{
    /// <summary>
    /// Whether plain clicks on same-site links inside raw HTML navigate through NetWasm.UI's router (like
    /// <c>Link</c>) instead of loading the page again. On by default; it applies only when a router is installed,
    /// to links under its base path. Ctrl/Shift/Meta/middle clicks, <c>target</c> and <c>download</c> links are left
    /// to the browser. Read when raw HTML mounts.
    /// </summary>
    public static bool InAppLinks { get; set; } = true;

    /// <summary>
    /// The HTML as <paramref name="policy"/> (default <see cref="RawHtmlPolicy.Default"/>) would show it, as a string:
    /// for a preview, or to see what was removed. Needs the browser: outside it (tests, prerendering) it returns an
    /// empty string, as raw content stays empty there.
    /// </summary>
    public static string Sanitize(string html, RawHtmlPolicy? policy = null) =>
        RawHtmlHost.Current.IsPrerendering ? string.Empty : RawHtmlHost.Current.Sanitize(html, policy ?? RawHtmlPolicy.Default);
}

/// <summary>
/// Element content that sets the element's children from HTML: <c>Div(Class("post"), Html.InnerHtml(body))</c> in C#, or
/// <c>&lt;article @attributes="Html.InnerHtml(body)"&gt;&lt;/article&gt;</c> in a template. The element must have no other children.
/// </summary>
public sealed class RawHtmlContent : IContent
{
    internal RawHtmlContent(Func<string> html, RawHtmlPolicy? policy, bool @unsafe)
    {
        Html = html;
        Policy = policy ?? RawHtmlPolicy.Default;
        Unsafe = @unsafe;
    }

    internal Func<string> Html { get; }

    internal RawHtmlPolicy Policy { get; }

    internal bool Unsafe { get; }

    public void ApplyTo(Element parent) => RawHtmlBinding.Bind(parent.Id, this, fragment: false);

    public static implicit operator Content(RawHtmlContent content) => Content.Of(content);

    /// <summary>So that <c>@attributes="Html.InnerHtml(...)"</c> works in templates (it takes a <c>Content[]</c>).</summary>
    public static implicit operator Content[](RawHtmlContent content) => [Content.Of(content)];
}

internal static class RawHtmlBinding
{
    /// <summary>
    /// Sets the HTML once the node is in the document, and again when it changes. For a fragment, the node is an
    /// anchor (a comment) and the HTML's nodes go just before it; they're removed when the owning scope is cleaned up.
    /// </summary>
    public static void Bind(int nodeId, RawHtmlContent content, bool fragment)
    {
        var host = RawHtmlHost.Current;
        object? node = null;

        void Apply(string value)
        {
            if (content.Unsafe) host.SetHtmlUnsafe(node!, value, fragment);
            else host.SetHtml(node!, value, content.Policy, fragment);
        }

        NetWasm.UI.Html.OnMount(() =>
        {
            Renderer.Flush();
            if (host.IsPrerendering)
            {
                // Written by the prerender hook: sanitized, or for the unsafe forms as it is if the build allows it.
                host.Prerender(nodeId, content.Html(), content.Policy, fragment, content.Unsafe);
                return;
            }
            var router = NetWasm.UI.Routing.Router.Current;
            host.ConfigureLinks(RawHtml.InAppLinks && router is not null, router?.BasePath ?? string.Empty);
            node = host.Node(nodeId);
            if (node is not null) Apply(content.Html());
        });

        new Effect(() =>
        {
            var value = content.Html();
            if (node is not null) Apply(value);
        });

        NetWasm.UI.Html.OnCleanup(() =>
        {
            if (node is null) return;
            if (fragment) host.Clear(node);
            host.Release(node);
            node = null;
        });
    }
}

public static class RawHtmlExtensions
{
    extension(Html)
    {
        /// <summary>Sets the element's content to <paramref name="html"/>, sanitized.</summary>
        public static RawHtmlContent InnerHtml(string html, RawHtmlPolicy? policy = null) => new(() => html, policy, false);

        /// <summary>Reactive: re-sanitized and replaced when the value changes.</summary>
        public static RawHtmlContent InnerHtml(Func<string> html, RawHtmlPolicy? policy = null) => new(html, policy, false);

        /// <summary>Not sanitized. Needs <c>trusted-types nwui-raw</c> under Trusted Types.</summary>
        public static RawHtmlContent InnerHtmlUnsafe(string html) => new(() => html, null, true);

        /// <summary>
        /// The HTML's nodes in place, with no element around them: a whole tree, or several siblings. Sanitized. The
        /// nodes are removed when the scope that rendered them is cleaned up.
        /// </summary>
        public static Node Raw(string html, RawHtmlPolicy? policy = null) => Fragment(new(() => html, policy, false));

        /// <summary>Reactive form of <c>Raw</c>.</summary>
        public static Node Raw(Func<string> html, RawHtmlPolicy? policy = null) => Fragment(new(html, policy, false));

        /// <summary>Not sanitized, in place.</summary>
        public static Node RawUnsafe(string html) => Fragment(new(() => html, null, true));
    }

    private static Node Fragment(RawHtmlContent content)
    {
        var anchor = new Anchor();
        RawHtmlBinding.Bind(anchor.Id, content, fragment: true);
        return anchor;
    }
}
