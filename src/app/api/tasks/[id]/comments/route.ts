import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const ctx = await requireUser();
  const { supabase } = ctx;

  const { data, error } = await supabase
    .from("comments")
    .select("id, task_id, user_id, body, created_at, author:profiles!comments_user_id_fkey(id, display_name, email)")
    .eq("task_id", id)
    .order("created_at", { ascending: true });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ comments: data ?? [] });
}
