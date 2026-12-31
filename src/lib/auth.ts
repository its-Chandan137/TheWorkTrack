import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Profile } from "@/lib/types";

// Deduped per server request (layout + page can both call without extra network round trips).
export const getCurrentUser = cache(async () => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return { supabase, user };
});

export const getCurrentProfile = cache(async (): Promise<{
  supabase: Awaited<ReturnType<typeof createClient>>;
  user: NonNullable<Awaited<ReturnType<typeof getCurrentUser>>["user"]>;
  profile: Profile;
} | null> => {
  const { supabase, user } = await getCurrentUser();
  if (!user) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, email, display_name, role, created_at")
    .eq("id", user.id)
    .single();

  if (!profile) return null;
  return { supabase, user, profile: profile as Profile };
});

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
