using System;
using System.Runtime.InteropServices.JavaScript;
using NetWasm.UI.Dom;
using NetWasm.UI.Reactive;

namespace NetWasm.UI.Contrib.RawHtml;

/// <summary>An allowlist both sanitizers understand. It can only narrow what is kept.</summary>
public sealed class RawHtmlPolicy
{
    private int id;

    public RawHtmlPolicy(string[] elements, string[] attributes)
    {
        Elements = elements;
        Attributes = attributes;
    }

    public string[] Elements { get; }

    public string[] Attributes { get; }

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

    internal int Id => id != 0 ? id : id = RawHtmlJs.DefinePolicy(string.Join(" ", Elements), string.Join(" ", Attributes));
}

/// <summary>
/// Element content that sets the element's children from HTML: <c>Div(Class("post"), Html.Raw(body))</c> in C#, or
/// <c>&lt;article @attributes="Html.Raw(body)"&gt;&lt;/article&gt;</c> in a template. The element must have no other children.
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

    /// <summary>So that <c>@attributes="Html.Raw(...)"</c> works in templates (it takes a <c>Content[]</c>).</summary>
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
        JSObject? node = null;

        void Apply(string value)
        {
            if (content.Unsafe) RawHtmlJs.SetHtmlUnsafe(node!, value, fragment);
            else RawHtmlJs.SetHtml(node!, value, content.Policy.Id, fragment);
        }

        NetWasm.UI.Html.OnMount(() =>
        {
            Renderer.Flush();
            if (RawHtmlJs.IsPrerendering())
            {
                // Written by the prerender host: sanitized, or for the unsafe forms as it is if the build allows it.
                RawHtmlJs.PrerenderHtml(nodeId, content.Html(), content.Policy.Id, fragment, content.Unsafe);
                return;
            }
            node = RawHtmlJs.NodeById(nodeId);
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
            if (fragment) RawHtmlJs.Clear(node);
            node.Dispose();
            node = null;
        });
    }
}

public static class RawHtmlExtensions
{
    extension(Html)
    {
        /// <summary>Sets the element's content to <paramref name="html"/>, sanitized.</summary>
        public static RawHtmlContent Raw(string html, RawHtmlPolicy? policy = null) => new(() => html, policy, false);

        /// <summary>Reactive: re-sanitized and replaced when the value changes.</summary>
        public static RawHtmlContent Raw(Func<string> html, RawHtmlPolicy? policy = null) => new(html, policy, false);

        /// <summary>Not sanitized. Needs <c>trusted-types nwui-raw</c> under Trusted Types.</summary>
        public static RawHtmlContent RawUnsafe(string html) => new(() => html, null, true);

        /// <summary>
        /// The HTML's nodes in place, with no element around them: a whole tree, or several siblings. Sanitized. The
        /// nodes are removed when the scope that rendered them is cleaned up.
        /// </summary>
        public static Node RawFragment(string html, RawHtmlPolicy? policy = null) => Fragment(new(() => html, policy, false));

        /// <summary>Reactive form of <c>RawFragment</c>.</summary>
        public static Node RawFragment(Func<string> html, RawHtmlPolicy? policy = null) => Fragment(new(html, policy, false));

        /// <summary>Not sanitized, in place.</summary>
        public static Node RawFragmentUnsafe(string html) => Fragment(new(() => html, null, true));
    }

    private static Node Fragment(RawHtmlContent content)
    {
        var anchor = new Anchor();
        RawHtmlBinding.Bind(anchor.Id, content, fragment: true);
        return anchor;
    }
}

internal static partial class RawHtmlJs
{
    private const string Module = "nwui.contrib.rawhtml";

    [JSImport("setHtml", Module)]
    internal static partial void SetHtml(JSObject node, string html, int policy, bool fragment);

    [JSImport("setHtmlUnsafe", Module)]
    internal static partial void SetHtmlUnsafe(JSObject node, string html, bool fragment);

    [JSImport("clear", Module)]
    internal static partial void Clear(JSObject anchor);

    [JSImport("definePolicy", Module)]
    internal static partial int DefinePolicy(string elements, string attributes);

    [JSImport("isPrerendering", Module)]
    internal static partial bool IsPrerendering();

    [JSImport("prerenderHtml", Module)]
    internal static partial void PrerenderHtml(int id, string html, int policy, bool fragment, bool @unsafe);

    // dom.mjs exports it for an app's own imports (element handles); it works for any node, anchors included.
    [JSImport("nodeById", "nwui.dom")]
    internal static partial JSObject? NodeById(int id);
}
