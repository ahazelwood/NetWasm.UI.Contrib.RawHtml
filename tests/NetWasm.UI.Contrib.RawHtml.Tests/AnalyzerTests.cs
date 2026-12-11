using System.Collections.Immutable;
using Microsoft.CodeAnalysis;
using Microsoft.CodeAnalysis.CSharp;
using Microsoft.CodeAnalysis.Diagnostics;
using NetWasm.UI.Contrib.RawHtml.Analyzers;

namespace NetWasm.UI.Contrib.RawHtml.Tests;

/// <summary>NWRAW001: raw HTML passed where NetWasm.UI shows text.</summary>
public class AnalyzerTests
{
    private const string Usings = """
        using System;
        using NetWasm.UI;
        using NetWasm.UI.Contrib.RawHtml;
        using static NetWasm.UI.Html;
        """;

    // Not NetWasm.UI's Text, and not this package's Raw: the analyzer must leave them alone.
    private const string Others = """
        namespace MyApp.UI { public static class Display { public static string Text<T>(Func<T> f) => f()!.ToString()!; } }
        namespace MyApp { public static class Markup { public static string Raw(string s) => s; } }
        """;

    private static ImmutableArray<Diagnostic> Analyze(string body)
    {
        var source = Usings + "\n" + Others + "\nstatic class C { static object M(string body) => " + body + "; }";
        var references = ((string)AppContext.GetData("TRUSTED_PLATFORM_ASSEMBLIES")!).Split(Path.PathSeparator)
            .Append(typeof(Html).Assembly.Location)
            .Append(typeof(RawHtmlPolicy).Assembly.Location)
            .Select(p => MetadataReference.CreateFromFile(p));
        var compilation = CSharpCompilation.Create("T", [CSharpSyntaxTree.ParseText(source, new CSharpParseOptions(LanguageVersion.Preview))],
            references, new CSharpCompilationOptions(OutputKind.DynamicallyLinkedLibrary));
        var errors = compilation.GetDiagnostics().Where(d => d.Severity == DiagnosticSeverity.Error).ToArray();
        Assert.True(errors.Length == 0, string.Join("\n", errors.Select(e => e.ToString())));
        return compilation.WithAnalyzers([new RawHtmlAsTextAnalyzer()]).GetAnalyzerDiagnosticsAsync().Result;
    }

    [Theory]
    [InlineData("Text(() => Html.Raw(body))", "Raw")]
    [InlineData("Text(() => Html.RawUnsafe(body))", "RawUnsafe")]
    [InlineData("Text(() => Html.InnerHtml(body))", "InnerHtml")]
    [InlineData("Text(() => Html.InnerHtmlUnsafe(body))", "InnerHtmlUnsafe")]
    [InlineData("Text(() => { return Html.Raw(body); })", "Raw")]
    public void Raw_html_shown_as_text_is_an_error(string code, string method)
    {
        var d = Assert.Single(Analyze(code));
        Assert.Equal("NWRAW001", d.Id);
        Assert.Equal(DiagnosticSeverity.Error, d.Severity);
        Assert.Contains($"Html.{method}(...)", d.GetMessage());
    }

    [Theory]
    [InlineData("Div(Html.Raw(body))")]
    [InlineData("Div(Class(\"a\"), Html.InnerHtml(() => body))")]
    [InlineData("Text(() => body)")]
    [InlineData("Text(() => Html.Raw(body).ToString())")]
    [InlineData("new Func<Node>(() => Html.Raw(body))")]
    [InlineData("MyApp.UI.Display.Text(() => Html.Raw(body))")]
    [InlineData("Text(() => MyApp.Markup.Raw(body))")]
    public void Other_uses_are_fine(string code) => Assert.Empty(Analyze(code));
}
