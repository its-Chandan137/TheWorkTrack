"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireUser, canManage } from "@/lib/auth";
import { normalizeSections } from "@/lib/utils";
import type { TaskSection } from "@/lib/types";

function parseSections(raw: FormDataEntryValue | null): TaskSection[] {
  if (typeof raw !== "string" || !raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return normalizeSections(parsed).map((s) => ({
      heading: s.heading.trim() || "Untitled",
      description: s.description,
      checklist: s.checklist.filter((c) => c.text.trim().length > 0),
    }));
  } catch {
    return [];
  }
}

export async function createTask(formData: FormData) {
  const { supabase, profile } = await requireUser();
  if (!canManage(profile.role)) redirect("/projects");

  const projectId = String(formData.get("project_id") ?? "");
  const title = String(formData.get("title") ?? "").trim();
  const summary = String(formData.get("summary") ?? "").trim();
  const status = String(formData.get("status") ?? "todo");
  const priorityRaw = String(formData.get("priority") ?? "");
  const dueDateRaw = String(formData.get("due_date") ?? "");
  const assigneeRaw = String(formData.get("assignee_id") ?? "");
  const sections = parseSections(formData.get("sections_json"));

  if (!projectId || !title) {
    redirect(`/projects/${projectId}/tasks/new?error=${encodeURIComponent("Title is required.")}`);
  }

  const { data, error } = await supabase
    .from("tasks")
    .insert({
      project_id: projectId,
      title,
      summary,
      status: ["todo", "in_progress", "done"].includes(status) ? status : "todo",
      priority: ["low", "medium", "high"].includes(priorityRaw) ? priorityRaw : null,
      due_date: dueDateRaw || null,
      assignee_id: assigneeRaw || null,
      sections,
      created_by: profile.id,
    })
    .select("id")
    .single();

  if (error) {
    redirect(`/projects/${projectId}/tasks/new?error=${encodeURIComponent(error.message)}`);
  }

  revalidatePath(`/projects/${projectId}`);
  redirect(`/tasks/${data.id}`);
}

export async function updateTask(formData: FormData) {
  const { supabase, profile } = await requireUser();
  if (!canManage(profile.role)) redirect("/projects");

  const id = String(formData.get("id") ?? "");
  const projectId = String(formData.get("project_id") ?? "");
  const title = String(formData.get("title") ?? "").trim();
  const summary = String(formData.get("summary") ?? "").trim();
  const status = String(formData.get("status") ?? "todo");
  const priorityRaw = String(formData.get("priority") ?? "");
  const dueDateRaw = String(formData.get("due_date") ?? "");
  const assigneeRaw = String(formData.get("assignee_id") ?? "");
  const sections = parseSections(formData.get("sections_json"));

  if (!id || !title) {
    redirect(`/tasks/${id}/edit?error=${encodeURIComponent("Title is required.")}`);
  }

  const { error } = await supabase
    .from("tasks")
    .update({
      title,
      summary,
      status: ["todo", "in_progress", "done"].includes(status) ? status : "todo",
      priority: ["low", "medium", "high"].includes(priorityRaw) ? priorityRaw : null,
      due_date: dueDateRaw || null,
      assignee_id: assigneeRaw || null,
      sections,
    })
    .eq("id", id);

  if (error) {
    redirect(`/tasks/${id}/edit?error=${encodeURIComponent(error.message)}`);
  }

  revalidatePath(`/tasks/${id}`);
  if (projectId) revalidatePath(`/projects/${projectId}`);
  redirect(`/tasks/${id}`);
}

export async function deleteTask(formData: FormData) {
  const { supabase, profile } = await requireUser();
  if (!canManage(profile.role)) redirect("/projects");

  const id = String(formData.get("id") ?? "");
  const projectId = String(formData.get("project_id") ?? "");

  const { error } = await supabase.from("tasks").delete().eq("id", id);
  if (error) {
    redirect(`/tasks/${id}?error=${encodeURIComponent(error.message)}`);
  }
  if (projectId) revalidatePath(`/projects/${projectId}`);
  redirect(projectId ? `/projects/${projectId}` : "/projects");
}

export async function toggleChecklistItem(formData: FormData) {
  const { supabase, profile } = await requireUser();
  if (!canManage(profile.role)) return; // readers can't toggle (RLS will also block)

  const taskId = String(formData.get("task_id") ?? "");
  const sectionIndex = Number(formData.get("section_index"));
  const itemIndex = Number(formData.get("item_index"));

  if (!taskId || Number.isNaN(sectionIndex) || Number.isNaN(itemIndex)) return;

  const { data: task } = await supabase
    .from("tasks")
    .select("id, project_id, sections")
    .eq("id", taskId)
    .single();
  if (!task) return;

  const sections = normalizeSections(task.sections);
  const section = sections[sectionIndex];
  if (!section || !section.checklist[itemIndex]) return;

  section.checklist[itemIndex].done = !section.checklist[itemIndex].done;

  await supabase.from("tasks").update({ sections }).eq("id", taskId);
  revalidatePath(`/tasks/${taskId}`);
  revalidatePath(`/projects/${task.project_id}`);
}

export async function addComment(formData: FormData) {
  const { supabase, profile } = await requireUser();
  const taskId = String(formData.get("task_id") ?? "");
  const body = String(formData.get("body") ?? "").trim();
  if (!taskId || !body) return;

  await supabase.from("comments").insert({
    task_id: taskId,
    user_id: profile.id,
    body,
  });

  revalidatePath(`/tasks/${taskId}`);
}

export async function deleteComment(formData: FormData) {
  const { supabase } = await requireUser();
  const commentId = String(formData.get("comment_id") ?? "");
  const taskId = String(formData.get("task_id") ?? "");
  if (!commentId) return;

  // RLS allows own comment delete or admin delete any.
  await supabase.from("comments").delete().eq("id", commentId);
  if (taskId) revalidatePath(`/tasks/${taskId}`);
}
