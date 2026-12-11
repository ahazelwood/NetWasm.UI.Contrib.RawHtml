using NetWasm.UI;
using NetWasm.UI.Contrib;
using static NetWasm.UI.Html;

namespace Examples.Components;

/// <summary>A comment someone posted: who wrote it, and their HTML.</summary>
public sealed class Comment
{
    public Comment(int id, string author, string bodyHtml)
    {
        Id = id;
        Author = author;
        BodyHtml = bodyHtml;
    }

    public int Id { get; }

    public string Author { get; }

    public string BodyHtml { get; }
}

/// <summary>
/// Shows a <see cref="Comment"/>. The body is HTML from a user, so it uses <see cref="RawHtmlPolicy.UserContent"/>:
/// no ids, links to other sites get rel="nofollow ugc noopener", and images load lazily.
/// </summary>
public sealed class CommentCard : Component
{
    public Comment Comment { get; set; } = new(0, "", "");

    protected override Node Build() =>
        El("article",
            Class("comment"),
            Attr("data-comment", Comment.Id.ToString()),
            Header(Strong(Comment.Author), " wrote:"),
            Div(Class("comment-body"), Html.InnerHtml(Comment.BodyHtml, RawHtmlPolicy.UserContent)));
}
