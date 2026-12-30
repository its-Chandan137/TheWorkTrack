import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireUser, canManage } from "@/lib/auth";
import { updateProject } from "../../actions";

export default async function EditProjectPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const { supabase, profile } = await requireUser();
  if (!canManage(profile.role)) redirect(`/projects/${id}`);

  const { data: project } = await supabase.from("projects").select("*").eq("id", id).single();
  if (!project) notFound();

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <Link href={`/projects/${id}`} className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-foreground">
          <ArrowLeft size={15} />
          Back to project
        </Link>
        <h1 className="mt-3 text-2xl font-semibold text-foreground">Edit project</h1>
      </div>

      {sp.error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">
          {sp.error}
        </div>
      )}

      <form action={updateProject} className="rounded-2xl border border-border bg-surface p-6 shadow-soft space-y-5">
        <input type="hidden" name="id" value={project.id} />
        <div>
          <label htmlFor="name" className="block text-sm font-medium text-foreground mb-1.5">
            Project name <span className="text-red-500">*</span>
          </label>
          <input
            id="name"
            name="name"
            required
            maxLength={120}
            defaultValue={project.name}
            className="w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm text-foreground outline-none focus:ring-2 focus:ring-accent/30 focus:border-accent"
          />
        </div>
        <div>
          <label htmlFor="description" className="block text-sm font-medium text-foreground mb-1.5">
            Description
          </label>
          <textarea
            id="description"
            name="description"
            rows={4}
            defaultValue={project.description ?? ""}
            className="w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm text-foreground outline-none focus:ring-2 focus:ring-accent/30 focus:border-accent resize-y"
          />
        </div>
        <div className="flex items-center gap-3 pt-2">
          <button
            type="submit"
            className="rounded-lg bg-accent px-4 py-2.5 text-sm font-medium text-white hover:opacity-90 transition-opacity"
          >
            Save changes
          </button>
          <Link href={`/projects/${id}`} className="rounded-lg px-4 py-2.5 text-sm font-medium text-muted hover:text-foreground hover:bg-surface-muted">
            Cancel
          </Link>
        </div>
      </form>
    </div>
  );
}
