import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Profile } from "@/lib/types";

export async function getCurrentUser() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return { supabase, user };
}

export async function getCurrentProfile(): Promise<{
  supabase: Awaited<ReturnType<typeof createClient>>;
  user: NonNullable<Awaited<ReturnType<typeof getCurrentUser>>["user"]>;
  profile: Profile;
} | null> {
  const { supabase, user } = await getCurrentUser();
  if (!user) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single();

  if (!profile) {
    // Profile should be created by trigger; fallback for edge cases.
    return null;
  }

  return { supabase, user, profile: profile as Profile };
}

export async function requireUser() {
  const ctx = await getCurrentProfile();
  if (!ctx) redirect("/login");
  return ctx;
}

export function canManage(role: string | undefined) {
  return role === "admin" || role === "developer";
}

export function isAdmin(role: string | undefined) {
  return role === "admin";
}
