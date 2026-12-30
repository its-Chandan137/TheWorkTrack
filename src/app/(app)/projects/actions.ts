"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireUser, canManage } from "@/lib/auth";

export async function createProject(formData: FormData) {
  const { supabase, profile } = await requireUser();
  if (!canManage(profile.role)) redirect("/projects?error=Not%20allowed");

  const name = String(formData.get("name") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  if (!name) redirect("/projects/new?error=Project%20name%20is%20required");

  const { data, error } = await supabase
    .from("projects")
    .insert({ name, description, created_by: profile.id })
    .select("id")
    .single();

  if (error) redirect(`/projects/new?error=${encodeURIComponent(error.message)}`);
  revalidatePath("/projects");
  redirect(`/projects/${data.id}`);
}

export async function updateProject(formData: FormData) {
  const { supabase, profile } = await requireUser();
  if (!canManage(profile.role)) redirect("/projects?error=Not%20allowed");

  const id = String(formData.get("id") ?? "");
  const name = String(formData.get("name") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  if (!id || !name) redirect(`/projects/${id}/edit?error=Name%20is%20required`);

  const { error } = await supabase
    .from("projects")
    .update({ name, description })
    .eq("id", id);

  if (error) redirect(`/projects/${id}/edit?error=${encodeURIComponent(error.message)}`);
  revalidatePath("/projects");
  revalidatePath(`/projects/${id}`);
  redirect(`/projects/${id}`);
}

export async function deleteProject(formData: FormData) {
  const { supabase, profile } = await requireUser();
  if (!canManage(profile.role)) redirect("/projects?error=Not%20allowed");

  const id = String(formData.get("id") ?? "");
  const { error } = await supabase.from("projects").delete().eq("id", id);
  if (error) redirect(`/projects/${id}?error=${encodeURIComponent(error.message)}`);
  revalidatePath("/projects");
  redirect("/projects");
}
