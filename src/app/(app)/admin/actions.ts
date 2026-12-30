"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireUser, isAdmin } from "@/lib/auth";

export async function updateUserRole(formData: FormData) {
  const { supabase, profile } = await requireUser();
  if (!isAdmin(profile.role)) {
    redirect("/projects?error=Not%20allowed");
  }

  const userId = String(formData.get("user_id") ?? "");
  const role = String(formData.get("role") ?? "");

  if (!userId || !["admin", "developer", "reader"].includes(role)) {
    redirect("/admin?error=Invalid%20request");
  }

  if (userId === profile.id) {
    redirect("/admin?error=You%20cannot%20change%20your%20own%20role.");
  }

  const { error } = await supabase
    .from("profiles")
    .update({ role })
    .eq("id", userId);

  if (error) {
    redirect(`/admin?error=${encodeURIComponent(error.message)}`);
  }

  revalidatePath("/admin");
  redirect("/admin?message=Role%20updated.");
}
