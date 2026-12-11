using Examples.Components;
using NetWasm.UI.Testing;

namespace Examples.Components.Tests;

// Components that use raw HTML run under NwUi.Testing like any other. There is no browser to sanitize with, so the
// raw content stays empty: test the structure here, and the HTML itself in the browser.
public class CommentCardTests
{
    [Fact]
    public void Shows_the_author_and_an_element_for_the_body()
    {
        using var r = TestRenderer.Render(new CommentCard { Comment = new(7, "Ada", "<p>Hi <b>there</b></p>") });

        Assert.Equal("Ada wrote:", r.Find("article.comment header").Text);
        Assert.Equal("7", r.Find("article.comment").GetAttribute("data-comment"));
        var body = r.Find(".comment-body");
        Assert.Empty(body.Children);
    }
}
