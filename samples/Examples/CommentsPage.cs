using System.Collections.Generic;
using Examples.Components;
using NetWasm.UI;
using NetWasm.UI.Reactive;
using static NetWasm.UI.Html;

namespace Examples;

internal static class CommentsPage
{
    private static readonly Signal<IReadOnlyList<Comment>> Comments = new(new List<Comment>
    {
        new(1, "Ada", "<p>Great post! My notes are <a href=\"https://notes.example/raw-html\">on my blog</a>.</p>"),
        new(2, "Grace", "<p>See also <a href=\"article\">the blog post example</a>. <img src=\"data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7\" alt=\"\"></p>"),
        new(3, "Mallory", "<p id=\"nwuiPrerender\" onmouseover=\"steal()\">Nothing to see here<script>steal()</script></p>"),
    });

    private static int nextId = 4;

    public static Node Build()
    {
        var draft = new Signal<string>("<p>Hello <b>everyone</b>!</p>");
        void Post()
        {
            if (string.IsNullOrWhiteSpace(draft.Value)) return;
            Comments.Value = new List<Comment>(Comments.Value) { new(nextId++, "You", draft.Value) };
            draft.Value = "";
        }

        return Example.Page(
            "User comments",
            "HTML from users, with RawHtmlPolicy.UserContent: no ids (so it can't shadow your globals), links to other sites get rel=\"nofollow ugc noopener\", and images load lazily. CommentCard lives in a netstandard2.1 component library with its own unit test.",
            Div(
                Div(Class("comments"), Each(Comments, c => c.Id, c => new CommentCard { Comment = c }.Render())),
                Form(Class("new-comment"), OnSubmit(_ => Post()),
                    Label(Strong("Your comment (HTML)"), Textarea(Attr("rows", "3"), Spread(Bind(draft)))),
                    Button(Type("submit"), "Post"))),
            """
            // Examples.Components/CommentCard.cs (netstandard2.1)
            El("article", Class("comment"),
                Header(Strong(Comment.Author), " wrote:"),
                Div(Class("comment-body"),
                    Html.InnerHtml(Comment.BodyHtml, RawHtmlPolicy.UserContent)))

            // The page
            Each(comments, c => c.Id, c => new CommentCard { Comment = c }.Render())
            """);
    }
}
