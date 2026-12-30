import Link from "next/link";
import { Plus, FolderKanban, Calendar, ArrowRight } from "lucide-react";
import { requireUser, canManage } from "@/lib/auth";
import { formatDate } from "@/lib/utils";

export default async function ProjectsPage() {
  const { supabase, profile } = await requireUser();

  const { data: projects, error } = await supabase
    .from("projects")
    .select("*, tasks(count)")
    .order("created_at", { ascending: false });

  const { data: taskCounts } = await supabase
    .from("tasks")
    .select("project_id, status");

  const countsByProject = new Map<string, { total: number; done: number; open: number }>();
  for (const t of taskCounts ?? []) {
    const entry = countsByProject.get(t.project_id) ?? { total: 0, done: 0, open: 0 };
    entry.total += 1;
    if (t.status === "done") entry.done += 1;
    else entry.open += 1;
    countsByProject.set(t.project_id, entry);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm text-muted">Workspace</p>
          <h1 className="text-2xl font-semibold text-foreground">Projects</h1>
          <p className="mt-1 text-sm text-muted">
            All projects are visible to everyone on the team.
          </p>
        </div>
        {canManage(profile.role) && (
          <Link
            href="/projects/new"
            className="inline-flex items-center gap-2 rounded-lg bg-accent px-4 py-2.5 text-sm font-medium text-white hover:opacity-90 transition-opacity self-start"
          >
            <Plus size={16} />
            New project
          </Link>
        )}
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">
          Failed to load projects: {error.message}
        </div>
      )}

      {!projects || projects.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-surface px-6 py-14 text-center">
          <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-surface-muted text-muted">
            <FolderKanban size={22} />
          </div>
          <h2 className="text-base font-medium text-foreground">No projects yet</h2>
          <p className="mt-1 text-sm text-muted">
            {canManage(profile.role)
              ? "Create the first project to start tracking work."
              : "Projects created by your team will appear here."}
          </p>
          {canManage(profile.role) && (
            <Link
              href="/projects/new"
              className="mt-4 inline-flex items-center gap-2 rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white hover:opacity-90"
            >
              <Plus size={16} />
              Create project
            </Link>
          )}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {projects.map((project) => {
            const counts = countsByProject.get(project.id) ?? { total: 0, done: 0, open: 0 };
            return (
              <Link
                key={project.id}
                href={`/projects/${project.id}`}
                className="group rounded-2xl border border-border bg-surface p-5 shadow-soft hover:border-accent/40 hover:shadow-md transition-all"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="font-semibold text-foreground truncate group-hover:text-accent transition-colors">
                      {project.name}
                    </h2>
                    <p className="mt-1 text-sm text-muted line-clamp-2 min-h-[2.5rem]">
                      {project.description || "No description."}
                    </p>
                  </div>
                  <ArrowRight size={16} className="mt-1 shrink-0 text-muted group-hover:text-accent transition-colors" />
                </div>

                <div className="mt-5 flex items-center justify-between gap-3 text-xs text-muted">
                  <div className="flex items-center gap-3">
                    <span className="inline-flex items-center rounded-full bg-surface-muted px-2 py-1 font-medium text-foreground">
                      {counts.total} {counts.total === 1 ? "task" : "tasks"}
                    </span>
                    <span>{counts.open} open</span>
                    <span>{counts.done} done</span>
                  </div>
                </div>
                <div className="mt-3 flex items-center gap-1.5 text-xs text-muted">
                  <Calendar size={13} />
                  <span>Created {formatDate(project.created_at)}</span>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
