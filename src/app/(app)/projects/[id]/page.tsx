import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft, Plus, Pencil, Trash2, Search, Filter, Calendar, User, ChevronRight, Upload,
} from "lucide-react";
import { requireUser, canManage } from "@/lib/auth";
import { formatDate, isOverdue, checklistProgress, cn } from "@/lib/utils";
import { deleteProject } from "../actions";
import { ConfirmSubmitButton } from "@/components/confirm-submit-button";
import type { TaskSection } from "@/lib/types";

type SearchParams = {
  q?: string;
  status?: string;
  priority?: string;
  assignee?: string;
  error?: string;
};

function statusLabel(status: string) {
  return status === "in_progress" ? "In progress" : status === "todo" ? "To do" : "Done";
}

function statusClasses(status: string) {
  switch (status) {
    case "done":
      return "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300";
    case "in_progress":
      return "bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300";
    default:
      return "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300";
  }
}

function priorityClasses(priority: string | null) {
  switch (priority) {
    case "high":
      return "bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-300";
    case "medium":
      return "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300";
    case "low":
      return "bg-sky-100 text-sky-800 dark:bg-sky-900/40 dark:text-sky-300";
    default:
      return "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400";
  }
}

export default async function ProjectPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<SearchParams>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const { supabase, profile } = await requireUser();

  const { data: project } = await supabase.from("projects").select("*").eq("id", id).single();
  if (!project) notFound();

  let query = supabase
    .from("tasks")
    .select("*, assignee:profiles!tasks_assignee_id_fkey(id, display_name, email)")
    .eq("project_id", id)
    .order("created_at", { ascending: false });

  if (sp.status && ["todo", "in_progress", "done"].includes(sp.status)) {
    query = query.eq("status", sp.status);
  }
  if (sp.priority && ["low", "medium", "high"].includes(sp.priority)) {
    query = query.eq("priority", sp.priority);
  }
  if (sp.assignee === "unassigned") {
    query = query.is("assignee_id", null);
  } else if (sp.assignee) {
    query = query.eq("assignee_id", sp.assignee);
  }
  if (sp.q && sp.q.trim()) {
    // Simple search across title/summary
    const q = sp.q.trim();
    query = query.or(`title.ilike.%${q.replace(/[%_,()]/g, "")}%,summary.ilike.%${q.replace(/[%_,()]/g, "")}%`);
  }

  const { data: tasks, error: tasksError } = await query;

  // For assignee filter options
  const { data: members } = await supabase
    .from("profiles")
    .select("id, display_name, email")
    .order("display_name");

  const canEdit = canManage(profile.role);
  const total = tasks?.length ?? 0;
  const doneCount = (tasks ?? []).filter((t) => t.status === "done").length;

  return (
    <div className="space-y-6">
      <div>
        <Link href="/projects" className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-foreground">
          <ArrowLeft size={15} />
          Back to projects
        </Link>
      </div>

      {sp.error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">
          {sp.error}
        </div>
      )}

      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0">
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="text-2xl font-semibold text-foreground">{project.name}</h1>
            <span className="rounded-full bg-surface-muted px-2.5 py-1 text-xs text-muted">
              {doneCount}/{total} done
            </span>
          </div>
          {project.description && (
            <p className="mt-2 text-sm text-muted max-w-3xl whitespace-pre-wrap">{project.description}</p>
          )}
          <p className="mt-2 text-xs text-muted">Created {formatDate(project.created_at)}</p>
        </div>

        {canEdit && (
          <div className="flex items-center gap-2 flex-wrap shrink-0">
            <Link
              href={`/projects/${id}/tasks/import`}
              className="inline-flex items-center gap-2 rounded-lg bg-accent px-4 py-2.5 text-sm font-medium text-white hover:opacity-90"
            >
              <Upload size={15} />
              Add task (JSON)
            </Link>
            <Link
              href={`/projects/${id}/tasks/new`}
              className="inline-flex items-center gap-2 rounded-lg border border-border bg-surface px-4 py-2.5 text-sm font-medium text-foreground hover:bg-surface-muted"
            >
              <Plus size={15} />
              New task
            </Link>
            <Link
              href={`/projects/${id}/edit`}
              className="inline-flex items-center gap-2 rounded-lg border border-border bg-surface px-3 py-2.5 text-sm text-muted hover:text-foreground hover:bg-surface-muted"
              title="Edit project"
            >
              <Pencil size={15} />
            </Link>
            <form action={deleteProject}>
              <input type="hidden" name="id" value={project.id} />
              <ConfirmSubmitButton
                confirmMessage="Delete this project and all its tasks? This cannot be undone."
                pendingLabel="..."
                className="inline-flex items-center gap-2 rounded-lg border border-border bg-surface px-3 py-2.5 text-sm text-muted hover:text-red-600 hover:border-red-200 hover:bg-red-50 dark:hover:bg-red-950/20 dark:hover:border-red-900/40"
                title="Delete project"
              >
                <Trash2 size={15} />
              </ConfirmSubmitButton>
            </form>
          </div>
        )}
      </div>

      {/* Filters */}
      <div className="rounded-2xl border border-border bg-surface p-4 shadow-soft">
        <form className="grid gap-3 md:grid-cols-4">
          <div className="md:col-span-1">
            <label className="block text-xs font-medium text-muted mb-1.5">Search</label>
            <div className="relative">
              <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
              <input
                name="q"
                defaultValue={sp.q ?? ""}
                placeholder="Search tasks..."
                className="w-full rounded-lg border border-border bg-background py-2.5 pl-9 pr-3 text-sm text-foreground outline-none focus:ring-2 focus:ring-accent/30 focus:border-accent"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-muted mb-1.5">Status</label>
            <select
              name="status"
              defaultValue={sp.status ?? ""}
              className="w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm text-foreground outline-none focus:ring-2 focus:ring-accent/30 focus:border-accent"
            >
              <option value="">All statuses</option>
              <option value="todo">To do</option>
              <option value="in_progress">In progress</option>
              <option value="done">Done</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-muted mb-1.5">Priority</label>
            <select
              name="priority"
              defaultValue={sp.priority ?? ""}
              className="w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm text-foreground outline-none focus:ring-2 focus:ring-accent/30 focus:border-accent"
            >
              <option value="">All priorities</option>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-muted mb-1.5">Assignee</label>
            <div className="flex gap-2">
              <select
                name="assignee"
                defaultValue={sp.assignee ?? ""}
                className="w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm text-foreground outline-none focus:ring-2 focus:ring-accent/30 focus:border-accent"
              >
                <option value="">All assignees</option>
                <option value="unassigned">Unassigned</option>
                {(members ?? []).map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.display_name || m.email}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                className="inline-flex items-center gap-2 rounded-lg bg-surface-muted border border-border px-3 py-2.5 text-sm font-medium text-foreground hover:bg-border/40"
                title="Apply filters"
              >
                <Filter size={15} />
              </button>
            </div>
          </div>
        </form>
      </div>

      {tasksError && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">
          Failed to load tasks: {tasksError.message}
        </div>
      )}

      {/* Task list */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-medium text-muted">
            {total} {total === 1 ? "task" : "tasks"}
            {(sp.q || sp.status || sp.priority || sp.assignee) ? " (filtered)" : ""}
          </h2>
          {(sp.q || sp.status || sp.priority || sp.assignee) && (
            <Link href={`/projects/${id}`} className="text-sm text-accent hover:underline">
              Clear filters
            </Link>
          )}
        </div>

        {!tasks || tasks.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-surface px-6 py-12 text-center">
            <p className="text-sm font-medium text-foreground">No tasks found</p>
            <p className="mt-1 text-sm text-muted">
              {sp.q || sp.status || sp.priority || sp.assignee
                ? "Try adjusting your filters."
                : canEdit
                  ? "Add the first task to this project."
                  : "Tasks added to this project will appear here."}
            </p>
          </div>
        ) : (
          <div className="rounded-2xl border border-border bg-surface shadow-soft overflow-hidden">
            <div className="divide-y divide-border">
              {tasks.map((task) => {
                const progress = checklistProgress(task.sections as TaskSection[]);
                const overdue = isOverdue(task.due_date, task.status);
                const assigneeName =
                  (task.assignee as { display_name?: string; email?: string } | null)?.display_name ||
                  (task.assignee as { display_name?: string; email?: string } | null)?.email ||
                  null;
                return (
                  <Link
                    key={task.id}
                    href={`/tasks/${task.id}`}
                    className="flex flex-col gap-3 px-4 py-4 hover:bg-surface-muted/60 transition-colors sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-medium text-foreground truncate">{task.title}</span>
                        <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-medium", statusClasses(task.status))}>
                          {statusLabel(task.status)}
                        </span>
                        {task.priority && (
                          <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-medium capitalize", priorityClasses(task.priority))}>
                            {task.priority}
                          </span>
                        )}
                        {overdue && (
                          <span className="rounded-full bg-red-100 px-2 py-0.5 text-[11px] font-medium text-red-700 dark:bg-red-900/40 dark:text-red-300">
                            Overdue
                          </span>
                        )}
                      </div>
                      {task.summary && <p className="mt-1 text-sm text-muted line-clamp-1">{task.summary}</p>}
                      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
                        <span className="inline-flex items-center gap-1.5">
                          <User size={13} />
                          {assigneeName || "Unassigned"}
                        </span>
                        <span className={cn("inline-flex items-center gap-1.5", overdue && "text-red-600 dark:text-red-400")}>
                          <Calendar size={13} />
                          {task.due_date ? `Due ${formatDate(task.due_date)}` : "No due date"}
                        </span>
                        {progress.total > 0 && (
                          <span className="inline-flex items-center gap-2">
                            <span className="h-1.5 w-20 overflow-hidden rounded-full bg-surface-muted border border-border/60">
                              <span
                                className="block h-full rounded-full bg-accent"
                                style={{ width: `${progress.percent}%` }}
                              />
                            </span>
                            {progress.done}/{progress.total} ({progress.percent}%)
                          </span>
                        )}
                      </div>
                    </div>
                    <ChevronRight size={16} className="hidden sm:block text-muted shrink-0" />
                  </Link>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
