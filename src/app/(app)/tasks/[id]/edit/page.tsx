import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireUser, canManage } from "@/lib/auth";
import { TaskForm } from "@/components/task-form";
import { updateTask } from "../../actions";
import type { Task } from "@/lib/types";

export default async function EditTaskPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const { supabase, profile } = await requireUser();
  if (!canManage(profile.role)) redirect(`/tasks/${id}`);

  const { data: task } = await supabase.from("tasks").select("*").eq("id", id).single();
  if (!task) notFound();

  const { data: members } = await supabase
    .from("profiles")
    .select("id, display_name, email")
    .order("display_name");

  const track = task.track === "devops" ? "devops" : "developer";
  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <Link href={`/projects/${task.project_id}?track=${track}&task=${task.id}`} className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-foreground">
          <ArrowLeft size={15} />
          Back to project
        </Link>
        <h1 className="mt-3 text-2xl font-semibold text-foreground">Edit task</h1>
      </div>

      {sp.error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">
          {sp.error}
        </div>
      )}

      <TaskForm
        action={updateTask}
        projectId={task.project_id}
        task={task as Task}
        members={(members ?? []) as { id: string; display_name: string | null; email: string }[]}
        submitLabel="Save changes"
      />
    </div>
  );
}
