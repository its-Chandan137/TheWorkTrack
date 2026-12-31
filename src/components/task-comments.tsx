"use client";

import { useState } from "react";
import { MessageSquare, Loader2 } from "lucide-react";
import { formatDate } from "@/lib/utils";
import { addCommentAction, deleteCommentAction } from "@/app/(app)/tasks/actions";
import { useToast } from "@/components/toast";

type Comment = {
  id: string;
  task_id: string;
  user_id: string;
  body: string;
  created_at: string;
  author?: { id: string; display_name: string | null; email: string } | null;
};

export function TaskComments({
  taskId,
  currentUserId,
  isAdmin,
  initialComments,
}: {
  taskId: string;
  currentUserId: string;
  isAdmin: boolean;
  initialComments: Comment[];
}) {
  const { toast } = useToast();
  const [comments, setComments] = useState<Comment[]>(initialComments);
  const [body, setBody] = useState("");
  const [pending, setPending] = useState(false);

  async function submit() {
    const text = body.trim();
    if (!text || pending) return;
    setPending(true);
    const tempId = `temp-${Date.now()}`;
    const optimistic: Comment = {
      id: tempId,
      task_id: taskId,
      user_id: currentUserId,
      body: text,
      created_at: new Date().toISOString(),
      author: { id: currentUserId, display_name: "You", email: "" },
    };
    setComments((prev) => [...prev, optimistic]);
    setBody("");
    const res = await addCommentAction({ taskId, body: text });
    setPending(false);
    if (!res.ok) {
      setComments((prev) => prev.filter((c) => c.id !== tempId));
      setBody(text);
      toast(res.error || "Could not post comment.", "error");
      return;
    }
    setComments((prev) => prev.map((c) => (c.id === tempId ? { ...c, id: res.id ?? c.id, created_at: res.created_at ?? c.created_at } : c)));
  }

  async function remove(commentId: string) {
    const before = comments;
    setComments((prev) => prev.filter((c) => c.id !== commentId));
    const res = await deleteCommentAction({ commentId, taskId });
    if (!res.ok) {
      setComments(before);
      toast(res.error || "Could not delete comment.", "error");
    }
  }

  return (
    <div className="rounded-2xl border border-border bg-surface p-6 shadow-soft">
      <div className="flex items-center gap-2 mb-5">
        <MessageSquare size={18} className="text-muted" />
        <h2 className="text-lg font-semibold text-foreground">Comments</h2>
        <span className="text-sm text-muted">({comments.length})</span>
      </div>

      <div className="space-y-4 mb-6">
        {comments.length === 0 ? (
          <p className="text-sm text-muted">No comments yet.</p>
        ) : (
          comments.map((comment) => {
            const author = comment.author;
            const canDelete = comment.user_id === currentUserId || isAdmin;
            return (
              <div key={comment.id} className="rounded-xl border border-border bg-background p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-medium text-foreground">
                      {author ? (author.display_name || author.email) : "Unknown user"}
                    </span>
                    <span className="text-xs text-muted">{formatDate(comment.created_at)}</span>
                  </div>
                  {canDelete && (
                    <button onClick={() => void remove(comment.id)} className="text-xs text-muted hover:text-red-600">Delete</button>
                  )}
                </div>
                <p className="mt-2 text-sm text-foreground whitespace-pre-wrap">{comment.body}</p>
              </div>
            );
          })
        )}
      </div>

      <div className="border-t border-border pt-4">
        <label htmlFor="body" className="block text-sm font-medium text-foreground mb-1.5">Add a comment</label>
        <textarea
          id="body"
          value={body}
          onChange={(e) => setBody(e.target.value)}
          rows={3}
          className="w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm text-foreground outline-none focus:ring-2 focus:ring-accent/30 focus:border-accent resize-y"
          placeholder="Write a comment..."
        />
        <div className="mt-3 flex justify-end">
          <button
            type="button"
            onClick={() => void submit()}
            disabled={pending || !body.trim()}
            className="inline-flex items-center gap-2 rounded-lg bg-accent px-4 py-2.5 text-sm font-medium text-white hover:opacity-90 disabled:opacity-50"
          >
            {pending && <Loader2 size={14} className="animate-spin" />}
            Post comment
          </button>
        </div>
      </div>
    </div>
  );
}
