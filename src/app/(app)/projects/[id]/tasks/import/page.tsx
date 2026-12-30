import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireUser, canManage } from "@/lib/auth";
import { TaskImportClient } from "./task-import-client";

export default async function ImportTaskPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { supabase, profile } = await requireUser();
  if (!canManage(profile.role)) redirect(`/projects/${id}`);

  const { data: project } = await supabase.from("projects").select("id, name").eq("id", id).single();
  if (!project) notFound();

  const { data: projects } = await supabase
    .from("projects")
    .select("id, name")
    .order("name");

  return (
    <div className="max-w-5xl space-y-6">
      <div>
        <Link href={`/projects/${id}`} className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-foreground">
          <ArrowLeft size={15} />
          Back to {project.name}
        </Link>
        <h1 className="mt-3 text-2xl font-semibold text-foreground">Add task from JSON</h1>
        <p className="mt-1 text-sm text-muted">
          Choose a project, paste task JSON, validate it, preview the result, then save.
        </p>
      </div>

      <TaskImportClient
        projects={(projects ?? []) as { id: string; name: string }[]}
        initialProjectId={project.id}
      />
    </div>
  );
}
