"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireUser, canManage } from "@/lib/auth";
import { normalizeSections } from "@/lib/utils";
import type { TaskSection } from "@/lib/types";

type ActionResult = { ok: true } | { ok: false; error: string };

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

function parseTrack(v: FormDataEntryValue | null): "developer" | "devops" {
  return v === "devops" ? "devops" : "developer";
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
  const track = parseTrack(formData.get("track"));
  const sections = parseSections(formData.get("sections_json"));

  if (!projectId || !title) {
    redirect(`/projects/${projectId}/tasks/new?track=${track}&error=${encodeURIComponent("Title is required.")}`);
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
      track,
      created_by: profile.id,
    })
    .select("id")
    .single();

  if (error) {
    redirect(`/projects/${projectId}/tasks/new?track=${track}&error=${encodeURIComponent(error.message)}`);
  }

  revalidatePath(`/projects/${projectId}`);
  redirect(`/projects/${projectId}?track=${track}&task=${data.id}`);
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
  const track = parseTrack(formData.get("track"));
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
      track,
    })
    .eq("id", id);

  if (error) {
    redirect(`/tasks/${id}/edit?error=${encodeURIComponent(error.message)}`);
  }

  revalidatePath(`/tasks/${id}`);
  if (projectId) revalidatePath(`/projects/${projectId}`);
  redirect(`/projects/${projectId}?track=${track}&task=${id}`);
}

export async function deleteTask(formData: FormData) {
  const { supabase, profile } = await requireUser();
  if (!canManage(profile.role)) redirect("/projects");

  const id = String(formData.get("id") ?? "");
  const projectId = String(formData.get("project_id") ?? "");
  const track = String(formData.get("track") ?? "developer");

  const { error } = await supabase.from("tasks").delete().eq("id", id);
  if (error) {
    redirect(`/tasks/${id}?error=${encodeURIComponent(error.message)}`);
  }
  if (projectId) revalidatePath(`/projects/${projectId}`);
  redirect(projectId ? `/projects/${projectId}?track=${track === "devops" ? "devops" : "developer"}` : "/projects");
}

export async function updateTaskFields(input: {
  taskId: string;
  projectId: string;
  patch: {
    status?: "todo" | "in_progress" | "done";
    priority?: "low" | "medium" | "high" | null;
    assignee_id?: string | null;
    track?: "developer" | "devops";
    title?: string;
  };
}): Promise<ActionResult> {
  const { supabase, profile } = await requireUser();
  if (!canManage(profile.role)) return { ok: false, error: "Permission denied." };

  const { taskId, projectId, patch } = input;
  const safe: Record<string, unknown> = {};
  if (patch.status && ["todo", "in_progress", "done"].includes(patch.status)) safe.status = patch.status;
  if (patch.priority === null || ["low", "medium", "high"].includes(patch.priority as string)) {
    if (patch.priority !== undefined) safe.priority = patch.priority;
  }
  if (patch.assignee_id !== undefined) safe.assignee_id = patch.assignee_id || null;
  if (patch.track && ["developer", "devops"].includes(patch.track)) safe.track = patch.track;
  if (typeof patch.title === "string") {
    const t = patch.title.trim();
    if (!t) return { ok: false, error: "Title is required." };
    safe.title = t;
  }

  if (Object.keys(safe).length === 0) return { ok: true };

  const { error } = await supabase.from("tasks").update(safe).eq("id", taskId);
  if (error) return { ok: false, error: error.message };

  revalidatePath(`/projects/${projectId}`);
  revalidatePath(`/tasks/${taskId}`);
  return { ok: true };
}

// Client sends the full updated sections to avoid read-modify-write races on rapid clicks.
export async function updateTaskSections(input: {
  taskId: string;
  projectId: string;
  sections: TaskSection[];
}): Promise<ActionResult> {
  const { supabase, profile } = await requireUser();
  if (!canManage(profile.role)) return { ok: false, error: "Permission denied." };

  const sections = normalizeSections(input.sections).map((s) => ({
    heading: s.heading.trim() || "Untitled",
    description: s.description,
    checklist: s.checklist.filter((c) => typeof c.text === "string"),
  }));

  const { error } = await supabase
    .from("tasks")
    .update({ sections })
    .eq("id", input.taskId);

  if (error) return { ok: false, error: error.message };
  revalidatePath(`/projects/${input.projectId}`);
  revalidatePath(`/tasks/${input.taskId}`);
  return { ok: true };
}

// Back-compat (older UI). Prefer updateTaskSections from the client.
export async function toggleChecklistItem(formData: FormData) {
  const { supabase, profile } = await requireUser();
  if (!canManage(profile.role)) return;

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

export async function addCommentAction(input: {
  taskId: string;
  body: string;
}): Promise<ActionResult & { id?: string; created_at?: string }> {
  const { supabase, profile } = await requireUser();
  const body = input.body.trim();
  if (!input.taskId || !body) return { ok: false, error: "Comment cannot be empty." };

  const { data, error } = await supabase
    .from("comments")
    .insert({ task_id: input.taskId, user_id: profile.id, body })
    .select("id, created_at")
    .single();

  if (error) return { ok: false, error: error.message };
  revalidatePath(`/tasks/${input.taskId}`);
  return { ok: true, id: data.id, created_at: data.created_at };
}

export async function deleteCommentAction(input: {
  commentId: string;
  taskId: string;
}): Promise<ActionResult> {
  const { supabase } = await requireUser();
  if (!input.commentId) return { ok: false, error: "Missing comment." };
  const { error } = await supabase.from("comments").delete().eq("id", input.commentId);
  if (error) return { ok: false, error: error.message };
  revalidatePath(`/tasks/${input.taskId}`);
  return { ok: true };
}

// Legacy form actions kept for compatibility.
export async function addComment(formData: FormData) {
  const taskId = String(formData.get("task_id") ?? "");
  const body = String(formData.get("body") ?? "");
  await addCommentAction({ taskId, body });
}

export async function deleteComment(formData: FormData) {
  const commentId = String(formData.get("comment_id") ?? "");
  const taskId = String(formData.get("task_id") ?? "");
  await deleteCommentAction({ commentId, taskId });
}
