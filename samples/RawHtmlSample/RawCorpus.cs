// Generated from tests/e2e/page3.mjs plus prerender-specific cases. Every vector, as element content and as a fragment.
using NetWasm.UI;
using NetWasm.UI.Contrib.RawHtml;
using static NetWasm.UI.Html;

namespace RawHtmlSample;

internal static class RawCorpus
{
    public static readonly string[] Vectors =
    [
        "<img src=x onerror=alert(1)>",
        "<img src=\"https://ok.example/a.png\" alt=\"a\" width=\"10\">",
        "<a href=\"javascript:alert(1)\">x</a>",
        "<a href=\"https://ok.example\" target=\"_blank\" class=\"c\">ok</a>",
        "<script>alert(1)</script><b>bold</b>",
        "<svg><g onload=alert(1)></g></svg>",
        "<iframe src=\"https://example.com\"></iframe>",
        "<form action=\"javascript:alert(1)\"><button>go</button></form>",
        "<math><mtext><table><mglyph><style><img src=x onerror=alert(1)>",
        "<p style=\"color:red\" class=\"c\" id=\"i\" data-x=\"1\">styled</p>",
        "<base href=\"https://evil.example/\">",
        "<noscript><p title=\"</noscript><img src=x onerror=alert(1)>\"></noscript>",
        "<table><tr><td colspan=\"2\">c</td></tr></table>",
        "<pre><code class=\"language-cs\">var x = 1 &lt; 2;</code></pre>",
        "<a href=\"data:text/html,<script>alert(1)</script>\">d</a>",
        "<img src=\"data:image/png;base64,AAAA\">",
        "<details open><summary>s</summary>t</details>",
        "<!-- c --><p>after comment</p>",
        "<div id=\"x\"><input autofocus onfocus=alert(1)></div>",
        "<a href=\"  JaVaScRiPt:alert(1)\">ws</a>",
        "<svg><style><img src=x onerror=alert(1)></style></svg>",
        "<math><mi><a href=\"javascript:alert(1)\">m</a></mi></math>",
        "<a href=\"java&#x09;script:alert(1)\">tab</a>",
        "<a href=\"&#106;avascript:alert(1)\">ent</a>",
        "<img src=\"x\" onerror=\"alert(1)\" srcset=\"y\">",
        "<p onclick=\"alert(1)\" ONCLICK=\"alert(1)\">c</p>",
        "<template><img src=x onerror=alert(1)></template>",
        "<style>*{color:red}</style><p>s</p>",
        "<textarea><img src=x onerror=alert(1)></textarea>",
        "<title><img src=x onerror=alert(1)></title>",
        "<select><option><img src=x onerror=alert(1)></option></select>",
        "<table><tr><td><img src=x onerror=alert(1)>",
        "<p>unclosed <b>bold <i>both</p>",
        "<form><math><mtext></form><form><mglyph><style></math><img src onerror=alert(1)>",
        "<svg></p><style><a id=\"</style><img src=1 onerror=alert(1)>\">",
        "<math><mtext><table><mglyph><style><!--</style><img title=\"--&gt;&lt;img src=1 onerror=alert(1)&gt;\">",
        "<a href=\"data:image/png;base64,AAAA\">d</a>",
        "<img src=\"data:image/svg+xml;base64,PHN2Zz4=\">",
        "<a href=\"//ok.example/path\">protocol-relative</a>",
        "<a href=\"mailto:a@b.example\">mail</a>",
        "<img src=x onerror=alert(1)//",
        "<<img src=x onerror=alert(1)//>>",
        "<a/href=\"javascript:alert(1)\">slash</a>",
        "<h1>Title</h1><p>Para with <a href=\"/rel\">link</a> and <code>x &amp;&amp; y</code></p><ul><li>a</li></ul>",
        "<a href=\"javascript&#58;alert(1)\">c58</a>",
        "<a href=\"javascript&#58alert(1)\">c58nosemi</a>",
        "<a href=\"javascript&colon;alert(1)\">colon</a>",
        "<a href=\"&#x6A;avascript:alert(1)\">hex</a>",
        "<a href=\"java&#x0A;script:alert(1)\">nl</a>",
        "<a href=\"&#38;#58;\">double</a>",
        "<a href=\"java&Tab;script:alert(1)\">tabent</a>",
        "<a href=\"&#0;javascript:alert(1)\">nul</a>",
        "<img src=\"x\" title=\"&quot; onerror=&quot;alert(1)\">",
        "<p title='a\" onmouseover=\"alert(1)'>sq</p>",
        "<p>a &lt;script&gt;alert(1)&lt;/script&gt; b</p>",
        "<p>&lt;img src=x onerror=alert(1)&gt;</p>",
        "<b>x</b><!-- <img src=x onerror=alert(1)> -->",
        "<p>unterminated <a href=\"https://ok.example",
        "<a href=javascript:alert(1)>unquoted</a>",
        "<P ONCLICK=alert(1)>upper</P>",
        "<scr<script>ipt>alert(1)</script>",
        "</p><img src=x onerror=alert(1)>",
        "<a href=\"https://ok.example\" title=\"x>y\">gt in attr</a>",
        "<p>caf&eacute; &amp; &copy; &#169;</p>",
    ];

    public static Node Page()
    {
        var items = new Content[Vectors.Length * 2 + 1];
        items[0] = Id("corpus");
        for (var i = 0; i < Vectors.Length; i++)
        {
            items[1 + i * 2] = Div(Class("c"), Attr("data-i", i.ToString()), Html.Raw(Vectors[i]));
            items[2 + i * 2] = Div(Class("f"), Attr("data-i", i.ToString()), Html.RawFragment(Vectors[i]));
        }
        return Section(items);
    }
}
