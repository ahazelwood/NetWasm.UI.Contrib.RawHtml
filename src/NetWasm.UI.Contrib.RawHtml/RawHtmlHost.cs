namespace NetWasm.UI.Contrib;

/// <summary>
/// Where raw HTML goes: the browser module (nwui.contrib.rawhtml) in apps, a fake in unit tests. Node handles are
/// opaque to the binding.
/// </summary>
internal interface IRawHtmlHost
{
    /// <summary>True while publish-time prerendering runs the app (the DOM is NwUi.Browser's in-memory one).</summary>
    bool IsPrerendering { get; }

    /// <summary>The handle of the renderer's node <paramref name="id"/>, or null if it isn't in the document.</summary>
    object? Node(int id);

    void SetHtml(object node, string html, RawHtmlPolicy policy, bool fragment);

    void SetHtmlUnsafe(object node, string html, bool fragment);

    /// <summary>Removes the nodes a fragment put before its anchor.</summary>
    void Clear(object anchor);

    /// <summary>Releases a handle from <see cref="Node"/>.</summary>
    void Release(object node);

    /// <summary>While prerendering: hands the HTML to the prerender hook for node <paramref name="id"/>.</summary>
    void Prerender(int id, string html, RawHtmlPolicy policy, bool fragment, bool @unsafe);

    /// <summary>Whether plain clicks on same-site links under <paramref name="basePath"/> go through the router.</summary>
    void ConfigureLinks(bool enabled, string basePath);

    /// <summary>The sanitized HTML as a string.</summary>
    string Sanitize(string html, RawHtmlPolicy policy);
}

internal static class RawHtmlHost
{
    /// <summary>The host bindings use; read once per binding. Tests replace it.</summary>
    internal static IRawHtmlHost Current { get; set; } = CreateDefault();

    private static IRawHtmlHost CreateDefault() =>
#if NETWASM_BROWSER
        new BrowserRawHtmlHost();
#else
        // Outside the browser (net10.0, e.g. NwUi.Testing's TestRenderer) there is no DOM to write HTML into.
        NullRawHtmlHost.Instance;
#endif
}

/// <summary>Writes nothing: raw HTML stays empty where there is no browser.</summary>
internal sealed class NullRawHtmlHost : IRawHtmlHost
{
    public static readonly NullRawHtmlHost Instance = new();

    public bool IsPrerendering => false;

    public object? Node(int id) => null;

    public void SetHtml(object node, string html, RawHtmlPolicy policy, bool fragment) { }

    public void SetHtmlUnsafe(object node, string html, bool fragment) { }

    public void Clear(object anchor) { }

    public void Release(object node) { }

    public void Prerender(int id, string html, RawHtmlPolicy policy, bool fragment, bool @unsafe) { }

    public void ConfigureLinks(bool enabled, string basePath) { }

    public string Sanitize(string html, RawHtmlPolicy policy) => string.Empty;
}
