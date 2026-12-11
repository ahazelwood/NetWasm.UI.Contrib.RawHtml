namespace NetWasm.UI.Contrib.Tests;

/// <summary>Records what the binding asks the browser module to do, keyed by the renderer's node ids.</summary>
internal sealed class FakeRawHtmlHost : IRawHtmlHost
{
    public bool IsPrerendering { get; set; }

    /// <summary>Node ids the browser would report as not in the document.</summary>
    public HashSet<int> Missing { get; } = [];

    public List<string> Calls { get; } = [];

    /// <summary>The last HTML written to each node (an element's content, or a fragment before its anchor).</summary>
    public Dictionary<int, string> Html { get; } = [];

    public Dictionary<int, RawHtmlPolicy?> Policy { get; } = [];

    public HashSet<int> Released { get; } = [];

    public object? Node(int id) => Missing.Contains(id) ? null : id;

    public void SetHtml(object node, string html, RawHtmlPolicy policy, bool fragment)
    {
        var id = (int)node;
        Calls.Add($"{(fragment ? "fragment" : "set")} {id} {html}");
        Html[id] = html;
        Policy[id] = policy;
    }

    public void SetHtmlUnsafe(object node, string html, bool fragment)
    {
        var id = (int)node;
        Calls.Add($"{(fragment ? "fragment-unsafe" : "set-unsafe")} {id} {html}");
        Html[id] = html;
        Policy[id] = null;
    }

    public void Clear(object anchor)
    {
        var id = (int)anchor;
        Calls.Add($"clear {id}");
        Html.Remove(id);
    }

    public void Release(object node) => Released.Add((int)node);

    /// <summary>Each ConfigureLinks call, as "enabled basePath".</summary>
    public List<string> Links { get; } = [];

    public void ConfigureLinks(bool enabled, string basePath) => Links.Add($"{enabled} {basePath}");

    public string Sanitize(string html, RawHtmlPolicy policy)
    {
        Calls.Add($"sanitize {html}");
        Policy[-1] = policy;
        return "sanitized:" + html;
    }

    public void Prerender(int id, string html, RawHtmlPolicy policy, bool fragment, bool @unsafe) =>
        Calls.Add($"prerender {id} {html} fragment={fragment} unsafe={@unsafe} policy={(policy == RawHtmlPolicy.Default ? "default" : policy == RawHtmlPolicy.Text ? "text" : "custom")}");
}
