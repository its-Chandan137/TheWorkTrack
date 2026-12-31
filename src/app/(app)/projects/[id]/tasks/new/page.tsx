import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireUser, canManage } from "@/lib/auth";
import { TaskForm } from "@/components/task-form";
import { createTask } from "@/app/(app)/tasks/actions";

export default async function NewTaskPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string; track?: string }>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const track = sp.track === "devops" ? "devops" : "developer";
  const { supabase, profile } = await requireUser();
  if (!canManage(profile.role)) redirect(`/projects/${id}`);

  const { data: project } = await supabase.from("projects").select("id, name").eq("id", id).single();
  if (!project) notFound();

  const { data: members } = await supabase
    .from("profiles")
    .select("id, display_name, email")
    .order("display_name");

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <Link href={`/projects/${id}?track=${track}`} className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-foreground">
          <ArrowLeft size={15} />
          Back to {project.name}
        </Link>
        <h1 className="mt-3 text-2xl font-semibold text-foreground">New task</h1>
        <p className="mt-1 text-sm text-muted">Create a task manually in the <span className="font-medium text-foreground">{track === "devops" ? "DevOps" : "Developer"}</span> tab. You can also <Link href={`/projects/${id}/tasks/import?track=${track}`} className="text-accent hover:underline">import from JSON</Link>.</p>
      </div>

      {sp.error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">
          {sp.error}
        </div>
      )}

      <TaskForm
        action={createTask}
        projectId={project.id}
        members={(members ?? []) as { id: string; display_name: string | null; email: string }[]}
        submitLabel="Create task"
        initialTrack={track}
      />
    </div>
  );
}
