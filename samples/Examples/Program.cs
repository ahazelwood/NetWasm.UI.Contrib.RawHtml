using System.Runtime.InteropServices.JavaScript;
using NetWasm.UI.Browser;

namespace Examples;

public static partial class Program
{
    [JSExport("start")]
    public static void Start()
    {
        // The router reads the base path from <base href>. Links inside raw HTML go through it (RawHtml.InAppLinks).
        BrowserApp.Start(new AppRoot(), "#app");
    }
}
