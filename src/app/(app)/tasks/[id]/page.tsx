import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Calendar, User, Pencil, Trash2, Clock, Flag } from "lucide-react";
import { requireUser, canManage } from "@/lib/auth";
import { formatDate, isOverdue, cn } from "@/lib/utils";
import { deleteTask } from "../actions";
import { ConfirmSubmitButton } from "@/components/confirm-submit-button";
import { TaskSections } from "@/components/task-sections";
import { TaskComments } from "@/components/task-comments";
import { TaskQuickMeta } from "@/components/task-quick-meta";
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

  const [taskRes, commentsRes, membersRes] = await Promise.all([
    supabase
      .from("tasks")
      .select(`id, project_id, title, summary, status, priority, due_date, assignee_id, sections, track, created_by, created_at,
        assignee:profiles!tasks_assignee_id_fkey(id, display_name, email),
        creator:profiles!tasks_created_by_fkey(id, display_name, email),
        project:projects!tasks_project_id_fkey(id, name)`)
      .eq("id", id)
      .single(),
    supabase
      .from("comments")
      .select("id, task_id, user_id, body, created_at, author:profiles!comments_user_id_fkey(id, display_name, email)")
      .eq("task_id", id)
      .order("created_at", { ascending: true }),
    supabase.from("profiles").select("id, display_name, email").order("display_name"),
  ]);

  const task = taskRes.data;
  if (!task) notFound();

  const sections = (task.sections ?? []) as TaskSection[];
  const canEdit = canManage(profile.role);
  const overdue = isOverdue(task.due_date, task.status);
  const assignee = task.assignee as unknown as { id: string; display_name: string | null; email: string } | null;
  const creator = task.creator as unknown as { id: string; display_name: string | null; email: string } | null;
  const project = task.project as unknown as { id: string; name: string } | null;
  const track = (task.track === "devops" ? "devops" : "developer") as "developer" | "devops";
  const members = (membersRes.data ?? []) as { id: string; display_name: string | null; email: string }[];

  return (
    <div className="max-w-5xl space-y-6">
      <div>
        <Link
          href={project ? `/projects/${project.id}?track=${track}&task=${task.id}` : "/projects"}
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
            <div className="flex items-center gap-2 flex-wrap mb-2 text-xs">
              {project && <Link href={`/projects/${project.id}?track=${track}`} className="text-accent hover:underline">{project.name}</Link>}
              <span className="text-muted">/</span>
              <span className="rounded-full bg-surface-muted px-2 py-0.5 text-muted capitalize">{track}</span>
            </div>
            <h1 className="text-2xl font-semibold text-foreground">{task.title}</h1>
            {task.summary && <p className="mt-2 text-sm text-muted whitespace-pre-wrap">{task.summary}</p>}

            <div className="mt-4 flex flex-wrap items-center gap-2">
              <span className={cn("rounded-full px-2.5 py-1 text-xs font-medium", statusClasses(task.status))}>{statusLabel(task.status)}</span>
              {task.priority ? (
                <span className={cn("rounded-full px-2.5 py-1 text-xs font-medium capitalize", priorityClasses(task.priority))}>
                  <span className="inline-flex items-center gap-1"><Flag size={12} />{task.priority} priority</span>
                </span>
              ) : (
                <span className={cn("rounded-full px-2.5 py-1 text-xs font-medium", priorityClasses(null))}>No priority</span>
              )}
              {overdue && <span className="rounded-full bg-red-100 px-2.5 py-1 text-xs font-medium text-red-700 dark:bg-red-900/40 dark:text-red-300">Overdue</span>}
            </div>
          </div>

          {canEdit && (
            <div className="flex items-center gap-2 shrink-0">
              <Link href={`/tasks/${task.id}/edit`} className="inline-flex items-center gap-2 rounded-lg border border-border bg-surface px-4 py-2.5 text-sm font-medium text-foreground hover:bg-surface-muted">
                <Pencil size={15} /> Edit
              </Link>
              <form action={deleteTask}>
                <input type="hidden" name="id" value={task.id} />
                <input type="hidden" name="project_id" value={task.project_id} />
                <input type="hidden" name="track" value={track} />
                <ConfirmSubmitButton
                  confirmMessage="Delete this task? This cannot be undone."
                  pendingLabel="Deleting..."
                  className="inline-flex items-center gap-2 rounded-lg border border-border bg-surface px-4 py-2.5 text-sm font-medium text-muted hover:text-red-600 hover:border-red-200 hover:bg-red-50 dark:hover:bg-red-950/20 dark:hover:border-red-900/40"
                >
                  <Trash2 size={15} /> Delete
                </ConfirmSubmitButton>
              </form>
            </div>
          )}
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4 border-t border-border pt-5">
          <div>
            <p className="text-xs font-medium text-muted uppercase tracking-wide">Assignee</p>
            <p className="mt-1.5 text-sm text-foreground inline-flex items-center gap-2"><User size={14} className="text-muted" />{assignee ? (assignee.display_name || assignee.email) : "Unassigned"}</p>
          </div>
          <div>
            <p className="text-xs font-medium text-muted uppercase tracking-wide">Due date</p>
            <p className={cn("mt-1.5 text-sm inline-flex items-center gap-2", overdue ? "text-red-600 dark:text-red-400" : "text-foreground")}><Calendar size={14} className={overdue ? "text-red-500" : "text-muted"} />{task.due_date ? formatDate(task.due_date) : "No due date"}</p>
          </div>
          <div>
            <p className="text-xs font-medium text-muted uppercase tracking-wide">Created</p>
            <p className="mt-1.5 text-sm text-foreground inline-flex items-center gap-2"><Clock size={14} className="text-muted" />{formatDate(task.created_at)}</p>
          </div>
          <div>
            <p className="text-xs font-medium text-muted uppercase tracking-wide">Created by</p>
            <p className="mt-1.5 text-sm text-foreground inline-flex items-center gap-2"><User size={14} className="text-muted" />{creator ? (creator.display_name || creator.email) : "Unknown"}</p>
          </div>
        </div>

        <TaskQuickMeta
          taskId={task.id}
          projectId={task.project_id}
          initialStatus={task.status as "todo" | "in_progress" | "done"}
          initialPriority={(task.priority as "low" | "medium" | "high" | null) ?? null}
          initialAssigneeId={task.assignee_id as string | null}
          initialTrack={track}
          members={members}
          canManage={canEdit}
        />
      </div>

      <div className="rounded-2xl border border-border bg-surface p-6 shadow-soft">
        <TaskSections taskId={task.id} projectId={task.project_id} initialSections={sections} canManage={canEdit} />
      </div>

      <TaskComments
        taskId={task.id}
        currentUserId={profile.id}
        isAdmin={profile.role === "admin"}
        initialComments={(commentsRes.data ?? []) as unknown as { id: string; task_id: string; user_id: string; body: string; created_at: string; author?: { id: string; display_name: string | null; email: string } | null }[]}
      />
    </div>
  );
}
