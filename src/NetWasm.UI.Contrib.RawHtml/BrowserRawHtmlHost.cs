#if NETWASM_BROWSER
using System.Collections.Generic;
using System.Runtime.InteropServices.JavaScript;

namespace NetWasm.UI.Contrib.RawHtml;

/// <summary>The browser module, nwui.contrib.rawhtml (build/rawhtml.mjs).</summary>
internal sealed class BrowserRawHtmlHost : IRawHtmlHost
{
    // Each policy is defined in the module once; its allowlist is sent as one space-separated string per list.
    private readonly Dictionary<RawHtmlPolicy, int> policies = new();
    private bool? prerendering;

    public bool IsPrerendering => prerendering ??= RawHtmlJs.IsPrerendering();

    public object? Node(int id) => RawHtmlJs.NodeById(id);

    public void SetHtml(object node, string html, RawHtmlPolicy policy, bool fragment) =>
        RawHtmlJs.SetHtml((JSObject)node, html, Id(policy), fragment);

    public void SetHtmlUnsafe(object node, string html, bool fragment) => RawHtmlJs.SetHtmlUnsafe((JSObject)node, html, fragment);

    public void Clear(object anchor) => RawHtmlJs.Clear((JSObject)anchor);

    public void Release(object node) => ((JSObject)node).Dispose();

    public void Prerender(int id, string html, RawHtmlPolicy policy, bool fragment, bool @unsafe) =>
        RawHtmlJs.PrerenderHtml(id, html, Id(policy), fragment, @unsafe);

    private int Id(RawHtmlPolicy policy)
    {
        if (!policies.TryGetValue(policy, out var id))
        {
            id = RawHtmlJs.DefinePolicy(string.Join(" ", policy.Elements), string.Join(" ", policy.Attributes));
            policies[policy] = id;
        }

        return id;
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
#endif
