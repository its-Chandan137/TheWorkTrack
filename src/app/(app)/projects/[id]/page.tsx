import Link from "next/link";
import { notFound } from "next/navigation";
import { Pencil } from "lucide-react";
import { requireUser, canManage } from "@/lib/auth";
import { deleteProject } from "../actions";
import { ConfirmSubmitButton } from "@/components/confirm-submit-button";
import { ProjectBoard } from "@/components/project-board";
import type { Task, TaskTrack } from "@/lib/types";

type SearchParams = {
  q?: string;
  status?: string;
  priority?: string;
  assignee?: string;
  track?: string;
  task?: string;
  error?: string;
};

export default async function ProjectPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<SearchParams>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const track: TaskTrack = sp.track === "devops" ? "devops" : "developer";
  const { supabase, profile } = await requireUser();

  const projectQuery = supabase
    .from("projects")
    .select("id, name, description, created_at")
    .eq("id", id)
    .single();

  const membersQuery = supabase
    .from("profiles")
    .select("id, display_name, email")
    .order("display_name");

  let tasksQuery = supabase
    .from("tasks")
    .select("id, project_id, title, summary, status, priority, due_date, assignee_id, sections, track, created_by, created_at, assignee:profiles!tasks_assignee_id_fkey(id, display_name, email)")
    .eq("project_id", id)
    .eq("track", track)
    .order("created_at", { ascending: false });

  if (sp.status && ["todo", "in_progress", "done"].includes(sp.status)) tasksQuery = tasksQuery.eq("status", sp.status);
  if (sp.priority && ["low", "medium", "high"].includes(sp.priority)) tasksQuery = tasksQuery.eq("priority", sp.priority);
  if (sp.assignee === "unassigned") tasksQuery = tasksQuery.is("assignee_id", null);
  else if (sp.assignee) tasksQuery = tasksQuery.eq("assignee_id", sp.assignee);
  if (sp.q && sp.q.trim()) {
    const q = sp.q.trim().replace(/[%_,()]/g, "");
    if (q) tasksQuery = tasksQuery.or(`title.ilike.%${q}%,summary.ilike.%${q}%`);
  }

  // Counts per track for tab badges (lightweight)
  const trackCountsQuery = supabase
    .from("tasks")
    .select("track")
    .eq("project_id", id);

  const [{ data: project }, { data: members }, { data: tasks, error: tasksError }, { data: trackRows }] =
    await Promise.all([projectQuery, membersQuery, tasksQuery, trackCountsQuery]);

  if (!project) notFound();

  const trackCounts = { developer: 0, devops: 0 };
  for (const row of trackRows ?? []) {
    const t = row.track === "devops" ? "devops" : "developer";
    trackCounts[t] += 1;
  }

  const canEdit = canManage(profile.role);
  const selectedTaskId = sp.task ?? null;

  return (
    <div className="space-y-4">
      {sp.error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">
          {sp.error}
        </div>
      )}

      <div className="flex flex-col gap-3 border-b border-border pb-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs text-muted mb-1">
            <Link href="/projects" className="hover:text-foreground">Projects</Link>
            <span>/</span>
            <span className="text-foreground truncate">{project.name}</span>
          </div>
          <h1 className="text-xl font-semibold tracking-tight text-foreground">{project.name}</h1>
          {project.description && <p className="mt-1 text-sm text-muted max-w-3xl line-clamp-2">{project.description}</p>}
        </div>
        {canEdit && (
          <div className="flex items-center gap-2 shrink-0">
            <Link
              href={`/projects/${id}/edit`}
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-surface px-2.5 text-xs font-medium text-muted hover:text-foreground hover:bg-surface-muted"
            >
              <Pencil size={13} />
              Edit
            </Link>
            <form action={deleteProject}>
              <input type="hidden" name="id" value={project.id} />
              <ConfirmSubmitButton
                confirmMessage="Delete this project and all its tasks? This cannot be undone."
                pendingLabel="..."
                className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-surface px-2.5 text-xs font-medium text-muted hover:text-red-600 hover:border-red-200 hover:bg-red-50 dark:hover:bg-red-950/20"
              >
                Delete
              </ConfirmSubmitButton>
            </form>
          </div>
        )}
      </div>

      {tasksError && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">
          Failed to load tasks: {tasksError.message}
        </div>
      )}

      <ProjectBoard
        projectId={project.id}
        projectName={project.name}
        track={track}
        trackCounts={trackCounts}
        tasks={(tasks ?? []) as unknown as Task[]}
        members={(members ?? []) as { id: string; display_name: string | null; email: string }[]}
        canManage={canEdit}
        currentUserId={profile.id}
        initialSelectedTaskId={selectedTaskId}
        filters={{ q: sp.q ?? "", status: sp.status ?? "", priority: sp.priority ?? "", assignee: sp.assignee ?? "" }}
      />
    </div>
  );
}
