"use server";

import { revalidatePath } from "next/cache";
import { requireUser, canManage } from "@/lib/auth";
import { toDbSections, validateTaskImport } from "@/lib/task-import";
import type { TaskImport } from "@/lib/types";

export async function importTasks(input: {
  projectId: string;
  track?: "developer" | "devops";
  tasks: TaskImport[];
}): Promise<{ ok: true; count: number } | { ok: false; error: string }> {
  const { supabase, profile } = await requireUser();
  if (!canManage(profile.role)) {
    return { ok: false, error: "You do not have permission to create tasks." };
  }

  const projectId = input.projectId;
  if (!projectId) return { ok: false, error: "Project is required." };

  // Verify project exists
  const { data: project, error: projectError } = await supabase
    .from("projects")
    .select("id")
    .eq("id", projectId)
    .single();
  if (projectError || !project) {
    return { ok: false, error: "Selected project was not found." };
  }

  // Server-side validation (defense in depth)
  const validated = validateTaskImport(JSON.stringify(input.tasks));
  if (!validated.ok) {
    return { ok: false, error: `Validation failed: ${validated.errors[0]}` };
  }

  const track = input.track === "devops" ? "devops" : "developer";
  const rows = validated.tasks.map((t) => ({
    project_id: projectId,
    title: t.title,
    summary: t.summary ?? "",
    priority: t.priority ?? null,
    due_date: t.due_date ?? null,
    sections: toDbSections(t.sections),
    status: "todo" as const,
    track,
    created_by: profile.id,
  }));

  const { error } = await supabase.from("tasks").insert(rows);
  if (error) {
    return { ok: false, error: error.message };
  }

  revalidatePath(`/projects/${projectId}`);
  revalidatePath("/projects");
  return { ok: true, count: rows.length };
}
