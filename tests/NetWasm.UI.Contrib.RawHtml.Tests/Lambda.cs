namespace NetWasm.UI.Contrib.Tests;

internal sealed class Lambda(Func<Node> build) : Component
{
    protected override Node Build() => build();
}
