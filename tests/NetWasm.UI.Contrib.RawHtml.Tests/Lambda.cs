namespace NetWasm.UI.Contrib.RawHtml.Tests;

internal sealed class Lambda(Func<Node> build) : Component
{
    protected override Node Build() => build();
}
