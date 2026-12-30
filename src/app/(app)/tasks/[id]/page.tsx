import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft, Calendar, User, Pencil, Trash2, Clock, Flag, CheckCircle2, Circle, MessageSquare,
} from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { requireUser, canManage } from "@/lib/auth";
import { formatDate, isOverdue, checklistProgress, cn } from "@/lib/utils";
import { deleteTask, toggleChecklistItem, addComment, deleteComment } from "../actions";
import { ConfirmSubmitButton } from "@/components/confirm-submit-button";
import type { TaskSection } from "@/lib/types";

function statusLabel(status: string) {
  return status === "in_progress" ? "In progress" : status === "todo" ? "To do" : "Done";
}
function statusClasses(status: string) {
  switch (status) {
    case "done": return "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300";
    case "in_progress": return "bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300";
    default: return "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300";
  }
}
function priorityClasses(priority: string | null) {
  switch (priority) {
    case "high": return "bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-300";
    case "medium": return "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300";
    case "low": return "bg-sky-100 text-sky-800 dark:bg-sky-900/40 dark:text-sky-300";
    default: return "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400";
  }
}

export default async function TaskDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const { supabase, profile } = await requireUser();

  const { data: task } = await supabase
    .from("tasks")
    .select(`
      *,
      assignee:profiles!tasks_assignee_id_fkey(id, display_name, email),
      creator:profiles!tasks_created_by_fkey(id, display_name, email),
      project:projects!tasks_project_id_fkey(id, name)
    `)
    .eq("id", id)
    .single();

  if (!task) notFound();

  const { data: comments } = await supabase
    .from("comments")
    .select("*, author:profiles!comments_user_id_fkey(id, display_name, email)")
    .eq("task_id", id)
    .order("created_at", { ascending: true });

  const sections = (task.sections ?? []) as TaskSection[];
  const progress = checklistProgress(sections);
  const canEdit = canManage(profile.role);
  const overdue = isOverdue(task.due_date, task.status);
  const assignee = task.assignee as { id: string; display_name: string | null; email: string } | null;
  const creator = task.creator as { id: string; display_name: string | null; email: string } | null;
  const project = task.project as { id: string; name: string } | null;

  return (
    <div className="max-w-5xl space-y-6">
      <div>
        <Link
          href={project ? `/projects/${project.id}` : "/projects"}
          className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-foreground"
        >
          <ArrowLeft size={15} />
          Back to {project?.name ?? "project"}
        </Link>
      </div>

      {sp.error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">
          {sp.error}
        </div>
      )}

      <div className="rounded-2xl border border-border bg-surface p-6 shadow-soft">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap mb-2">
              {project && (
                <Link href={`/projects/${project.id}`} className="text-xs text-accent hover:underline">
                  {project.name}
                </Link>
              )}
            </div>
            <h1 className="text-2xl font-semibold text-foreground">{task.title}</h1>
            {task.summary && <p className="mt-2 text-sm text-muted whitespace-pre-wrap">{task.summary}</p>}

            <div className="mt-4 flex flex-wrap items-center gap-2">
              <span className={cn("rounded-full px-2.5 py-1 text-xs font-medium", statusClasses(task.status))}>
                {statusLabel(task.status)}
              </span>
              {task.priority ? (
                <span className={cn("rounded-full px-2.5 py-1 text-xs font-medium capitalize", priorityClasses(task.priority))}>
                  <span className="inline-flex items-center gap-1"><Flag size={12} />{task.priority} priority</span>
                </span>
              ) : (
                <span className={cn("rounded-full px-2.5 py-1 text-xs font-medium", priorityClasses(null))}>
                  No priority
                </span>
              )}
              {overdue && (
                <span className="rounded-full bg-red-100 px-2.5 py-1 text-xs font-medium text-red-700 dark:bg-red-900/40 dark:text-red-300">
                  Overdue
                </span>
              )}
            </div>
          </div>

          {canEdit && (
            <div className="flex items-center gap-2 shrink-0">
              <Link
                href={`/tasks/${task.id}/edit`}
                className="inline-flex items-center gap-2 rounded-lg border border-border bg-surface px-4 py-2.5 text-sm font-medium text-foreground hover:bg-surface-muted"
              >
                <Pencil size={15} />
                Edit
              </Link>
              <form action={deleteTask}>
                <input type="hidden" name="id" value={task.id} />
                <input type="hidden" name="project_id" value={task.project_id} />
                <ConfirmSubmitButton
                  confirmMessage="Delete this task? This cannot be undone."
                  pendingLabel="Deleting..."
                  className="inline-flex items-center gap-2 rounded-lg border border-border bg-surface px-4 py-2.5 text-sm font-medium text-muted hover:text-red-600 hover:border-red-200 hover:bg-red-50 dark:hover:bg-red-950/20 dark:hover:border-red-900/40"
                >
                  <Trash2 size={15} />
                  Delete
                </ConfirmSubmitButton>
              </form>
            </div>
          )}
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4 border-t border-border pt-5">
          <div>
            <p className="text-xs font-medium text-muted uppercase tracking-wide">Assignee</p>
            <p className="mt-1.5 text-sm text-foreground inline-flex items-center gap-2">
              <User size={14} className="text-muted" />
              {assignee ? (assignee.display_name || assignee.email) : "Unassigned"}
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-muted uppercase tracking-wide">Due date</p>
            <p className={cn("mt-1.5 text-sm inline-flex items-center gap-2", overdue ? "text-red-600 dark:text-red-400" : "text-foreground")}>
              <Calendar size={14} className={overdue ? "text-red-500" : "text-muted"} />
              {task.due_date ? formatDate(task.due_date) : "No due date"}
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-muted uppercase tracking-wide">Created</p>
            <p className="mt-1.5 text-sm text-foreground inline-flex items-center gap-2">
              <Clock size={14} className="text-muted" />
              {formatDate(task.created_at)}
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-muted uppercase tracking-wide">Created by</p>
            <p className="mt-1.5 text-sm text-foreground inline-flex items-center gap-2">
              <User size={14} className="text-muted" />
              {creator ? (creator.display_name || creator.email) : "Unknown"}
            </p>
          </div>
        </div>
      </div>

      {/* Sections */}
      <div className="rounded-2xl border border-border bg-surface p-6 shadow-soft">
        <div className="flex items-center justify-between gap-4 mb-5">
          <div>
            <h2 className="text-lg font-semibold text-foreground">Sections</h2>
            <p className="text-sm text-muted">Task details and implementation notes.</p>
          </div>
          {progress.total > 0 && (
            <div className="text-right">
              <p className="text-sm font-medium text-foreground">{progress.percent}% complete</p>
              <p className="text-xs text-muted">{progress.done} of {progress.total} checklist items done</p>
            </div>
          )}
        </div>

        {progress.total > 0 && (
          <div className="mb-6 h-2 w-full overflow-hidden rounded-full bg-surface-muted border border-border/60">
            <div
              className="h-full rounded-full bg-accent transition-all"
              style={{ width: `${progress.percent}%` }}
            />
          </div>
        )}

        {sections.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border px-4 py-10 text-center text-sm text-muted">
            No sections yet.
          </div>
        ) : (
          <div className="space-y-6">
            {sections.map((section, si) => {
              const sectionProgress = checklistProgress([section]);
              return (
                <section key={si} className={cn("rounded-xl border border-border bg-background p-5", si > 0 && "")}>
                  <div className="flex items-start justify-between gap-3">
                    <h3 className="text-base font-semibold text-foreground">{section.heading}</h3>
                    {sectionProgress.total > 0 && (
                      <span className="text-xs text-muted shrink-0">
                        {sectionProgress.done}/{sectionProgress.total}
                      </span>
                    )}
                  </div>

                  {section.description && (
                    <div className="markdown mt-3 text-sm">
                      <ReactMarkdown remarkPlugins={[remarkGfm]}>{section.description}</ReactMarkdown>
                    </div>
                  )}

                  {section.checklist && section.checklist.length > 0 && (
                    <div className="mt-4 space-y-2">
                      {section.checklist.map((item, ci) => (
                        <div key={ci} className="flex items-start gap-3">
                          {canEdit ? (
                            <form action={toggleChecklistItem} className="mt-0.5">
                              <input type="hidden" name="task_id" value={task.id} />
                              <input type="hidden" name="section_index" value={si} />
                              <input type="hidden" name="item_index" value={ci} />
                              <button
                                type="submit"
                                className={cn(
                                  "flex h-5 w-5 items-center justify-center rounded border transition-colors",
                                  item.done
                                    ? "border-emerald-500 bg-emerald-500 text-white"
                                    : "border-border bg-surface hover:border-accent"
                                )}
                                aria-label={item.done ? "Mark as not done" : "Mark as done"}
                                title={item.done ? "Mark as not done" : "Mark as done"}
                              >
                                {item.done && <CheckCircle2 size={13} />}
                              </button>
                            </form>
                          ) : (
                            <span className={cn("mt-0.5 flex h-5 w-5 items-center justify-center rounded border", item.done ? "border-emerald-500 bg-emerald-500 text-white" : "border-border bg-surface")}>
                              {item.done ? <CheckCircle2 size={13} /> : <Circle size={13} className="text-transparent" />}
                            </span>
                          )}
                          <span className={cn("text-sm", item.done ? "text-muted line-through" : "text-foreground")}>
                            {item.text}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              );
            })}
          </div>
        )}
      </div>

      {/* Comments */}
      <div className="rounded-2xl border border-border bg-surface p-6 shadow-soft">
        <div className="flex items-center gap-2 mb-5">
          <MessageSquare size={18} className="text-muted" />
          <h2 className="text-lg font-semibold text-foreground">Comments</h2>
          <span className="text-sm text-muted">({comments?.length ?? 0})</span>
        </div>

        <div className="space-y-4 mb-6">
          {!comments || comments.length === 0 ? (
            <p className="text-sm text-muted">No comments yet.</p>
          ) : (
            comments.map((comment) => {
              const author = comment.author as { id: string; display_name: string | null; email: string } | null;
              const canDelete = comment.user_id === profile.id || profile.role === "admin";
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
                      <form action={deleteComment}>
                        <input type="hidden" name="comment_id" value={comment.id} />
                        <input type="hidden" name="task_id" value={task.id} />
                        <button type="submit" className="text-xs text-muted hover:text-red-600">
                          Delete
                        </button>
                      </form>
                    )}
                  </div>
                  <p className="mt-2 text-sm text-foreground whitespace-pre-wrap">{comment.body}</p>
                </div>
              );
            })
          )}
        </div>

        <form action={addComment} className="border-t border-border pt-4">
          <input type="hidden" name="task_id" value={task.id} />
          <label htmlFor="body" className="block text-sm font-medium text-foreground mb-1.5">
            Add a comment
          </label>
          <textarea
            id="body"
            name="body"
            required
            rows={3}
            className="w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm text-foreground outline-none focus:ring-2 focus:ring-accent/30 focus:border-accent resize-y"
            placeholder="Write a comment..."
          />
          <div className="mt-3 flex justify-end">
            <button
              type="submit"
              className="rounded-lg bg-accent px-4 py-2.5 text-sm font-medium text-white hover:opacity-90"
            >
              Post comment
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
