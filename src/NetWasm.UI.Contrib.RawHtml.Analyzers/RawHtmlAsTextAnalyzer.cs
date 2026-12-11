using System.Collections.Immutable;
using Microsoft.CodeAnalysis;
using Microsoft.CodeAnalysis.Diagnostics;
using Microsoft.CodeAnalysis.Operations;

namespace NetWasm.UI.Contrib.RawHtml.Analyzers;

/// <summary>
/// NWRAW001: raw HTML shown as text. In a .nwui template a bare <c>@Html.Raw(body)</c> becomes
/// <c>.Text(n, () => Html.Raw(body))</c>, which prints the result's type name instead of the HTML. The same happens
/// with <c>Text(() => Html.Raw(body))</c> written in C#. Template code carries #line directives, so the error points
/// at the .nwui line.
/// </summary>
[DiagnosticAnalyzer(LanguageNames.CSharp)]
public sealed class RawHtmlAsTextAnalyzer : DiagnosticAnalyzer
{
    public const string Id = "NWRAW001";

    internal static readonly DiagnosticDescriptor Rule = new(
        Id,
        "Raw HTML used as text",
        "Html.{0}(...) is shown as text here, not as HTML. In a template, write @render(Html.Raw(...)) to insert HTML in place, or @attributes=\"Html.InnerHtml(...)\" to fill an element.",
        "Usage",
        DiagnosticSeverity.Error,
        isEnabledByDefault: true,
        helpLinkUri: "https://github.com/ahazelwood/NetWasm.UI.Contrib.RawHtml/blob/main/docs/raw-html.md#in-templates");

    private static readonly ImmutableHashSet<string> Methods = ImmutableHashSet.Create("Raw", "RawUnsafe", "InnerHtml", "InnerHtmlUnsafe");

    public override ImmutableArray<DiagnosticDescriptor> SupportedDiagnostics => ImmutableArray.Create(Rule);

    public override void Initialize(AnalysisContext context)
    {
        // Template code is generated: it must be analyzed and reported too.
        context.ConfigureGeneratedCodeAnalysis(GeneratedCodeAnalysisFlags.Analyze | GeneratedCodeAnalysisFlags.ReportDiagnostics);
        context.EnableConcurrentExecution();
        context.RegisterCompilationStartAction(start =>
        {
            var extensions = start.Compilation.GetTypeByMetadataName("NetWasm.UI.Contrib.RawHtml.RawHtmlExtensions");
            if (extensions is null) return;
            start.RegisterOperationAction(c => Analyze(c, extensions), OperationKind.Invocation);
        });
    }

    private static void Analyze(OperationAnalysisContext context, INamedTypeSymbol extensions)
    {
        var invocation = (IInvocationOperation)context.Operation;
        var method = invocation.TargetMethod;
        if (!Methods.Contains(method.Name) || !DeclaredIn(method, extensions)) return;

        // The invocation must be what a lambda returns (possibly through a conversion)...
        var value = (IOperation)invocation;
        while (value.Parent is IConversionOperation conversion) value = conversion;
        if (value.Parent is not IReturnOperation { Parent: IBlockOperation { Parent: IAnonymousFunctionOperation lambda } }) return;

        // ...and that lambda an argument of NetWasm.UI's Text(...): Html.Text, or a template instance's Text.
        var parent = lambda.Parent;
        while (parent is IDelegateCreationOperation or IConversionOperation) parent = parent.Parent;
        if (parent is not IArgumentOperation { Parent: IInvocationOperation text }) return;
        if (text.TargetMethod.Name != "Text" || !InNetWasmUI(text.TargetMethod.ContainingType)) return;

        context.ReportDiagnostic(Diagnostic.Create(Rule, invocation.Syntax.GetLocation(), method.Name));
    }

    // Html.Raw is a C# 14 extension member: the method called may belong to the extension block, a type nested in
    // RawHtmlExtensions, or be its static implementation on RawHtmlExtensions itself.
    private static bool DeclaredIn(IMethodSymbol method, INamedTypeSymbol extensions)
    {
        for (var type = method.ContainingType; type is not null; type = type.ContainingType)
        {
            if (SymbolEqualityComparer.Default.Equals(type, extensions)) return true;
        }

        return false;
    }

    private static bool InNetWasmUI(INamedTypeSymbol type)
    {
        for (var ns = type.ContainingNamespace; ns is { IsGlobalNamespace: false }; ns = ns.ContainingNamespace)
        {
            if (ns.Name == "UI" && ns.ContainingNamespace is { Name: "NetWasm", ContainingNamespace.IsGlobalNamespace: true }) return true;
        }

        return false;
    }
}
