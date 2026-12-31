import Link from "next/link";
import { Plus, FolderKanban, ArrowRight } from "lucide-react";
import { requireUser, canManage } from "@/lib/auth";
import { formatDate } from "@/lib/utils";

export default async function ProjectsPage() {
  const { supabase, profile } = await requireUser();

  const [{ data: projects, error }, { data: taskRows }] = await Promise.all([
    supabase.from("projects").select("id, name, description, created_at").order("created_at", { ascending: false }),
    supabase.from("tasks").select("project_id, status"),
  ]);

  const countsByProject = new Map<string, { total: number; done: number; open: number }>();
  for (const t of taskRows ?? []) {
    const entry = countsByProject.get(t.project_id) ?? { total: 0, done: 0, open: 0 };
    entry.total += 1;
    if (t.status === "done") entry.done += 1;
    else entry.open += 1;
    countsByProject.set(t.project_id, entry);
  }

  return (
    <div className="space-y-5">
      <div className="flex items-end justify-between gap-4 border-b border-border pb-4">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-muted">Workspace</p>
          <h1 className="mt-1 text-xl font-semibold tracking-tight text-foreground">Projects</h1>
          <p className="mt-1 text-sm text-muted">All projects are visible to everyone on the team.</p>
        </div>
        {canManage(profile.role) && (
          <Link
            href="/projects/new"
            className="inline-flex h-8 items-center gap-1.5 rounded-md bg-accent px-3 text-xs font-medium text-white hover:opacity-90"
          >
            <Plus size={14} />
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
        <div className="rounded-xl border border-dashed border-border bg-surface px-6 py-14 text-center">
          <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-surface-muted text-muted">
            <FolderKanban size={22} />
          </div>
          <h2 className="text-base font-medium text-foreground">No projects yet</h2>
          <p className="mt-1 text-sm text-muted">
            {canManage(profile.role) ? "Create the first project to start tracking work." : "Projects created by your team will appear here."}
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-border bg-surface">
          <div className="grid grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_120px_120px_32px] gap-3 border-b border-border bg-surface-muted/50 px-4 py-2 text-[11px] font-medium uppercase tracking-wide text-muted max-sm:hidden">
            <span>Project</span>
            <span>Description</span>
            <span>Progress</span>
            <span>Created</span>
            <span />
          </div>
          <ul className="divide-y divide-border">
            {projects.map((project) => {
              const counts = countsByProject.get(project.id) ?? { total: 0, done: 0, open: 0 };
              return (
                <li key={project.id}>
                  <Link
                    href={`/projects/${project.id}`}
                    className="grid grid-cols-[minmax(0,1fr)_32px] sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_120px_120px_32px] gap-3 px-4 py-3 items-center hover:bg-surface-muted/40 transition-colors group"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-foreground group-hover:text-accent">{project.name}</p>
                      <p className="truncate text-xs text-muted sm:hidden">{counts.open} open · {counts.done} done</p>
                    </div>
                    <p className="hidden sm:block truncate text-xs text-muted">{project.description || "—"}</p>
                    <div className="hidden sm:flex items-center gap-2 text-xs text-muted">
                      <span className="font-medium text-foreground">{counts.done}/{counts.total}</span>
                      <div className="h-1.5 w-14 rounded-full bg-surface-muted border border-border/60 overflow-hidden">
                        <div className="h-full bg-accent rounded-full" style={{ width: `${counts.total ? (counts.done / counts.total) * 100 : 0}%` }} />
                      </div>
                    </div>
                    <span className="hidden sm:block text-xs text-muted">{formatDate(project.created_at)}</span>
                    <ArrowRight size={14} className="text-muted/50 justify-self-end" />
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
