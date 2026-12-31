"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { useToast } from "@/components/toast";
import { updateTaskFields } from "@/app/(app)/tasks/actions";

type Member = { id: string; display_name: string | null; email: string };

export function TaskQuickMeta({
  taskId,
  projectId,
  initialStatus,
  initialPriority,
  initialAssigneeId,
  initialTrack,
  members,
  canManage,
}: {
  taskId: string;
  projectId: string;
  initialStatus: "todo" | "in_progress" | "done";
  initialPriority: "low" | "medium" | "high" | null;
  initialAssigneeId: string | null;
  initialTrack: "developer" | "devops";
  members: Member[];
  canManage: boolean;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [status, setStatus] = useState(initialStatus);
  const [priority, setPriority] = useState<string>(initialPriority ?? "");
  const [assigneeId, setAssigneeId] = useState(initialAssigneeId ?? "");
  const [track, setTrack] = useState(initialTrack);
  const [saving, setSaving] = useState<string | null>(null);

  async function save(patch: { status?: "todo" | "in_progress" | "done"; priority?: "low" | "medium" | "high" | null; assignee_id?: string | null; track?: "developer" | "devops" }, key: string, rollback: () => void) {
    setSaving(key);
    const res = await updateTaskFields({ taskId, projectId, patch });
    setSaving(null);
    if (!res.ok) {
      rollback();
      toast(res.error || "Update failed.", "error");
    } else {
      router.refresh();
    }
  }

  if (!canManage) return null;

  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 border-t border-border pt-5 mt-5">
      <label className="space-y-1.5">
        <span className="text-xs font-medium text-muted uppercase tracking-wide">Status {saving === "status" && <Loader2 size={11} className="inline animate-spin" />}</span>
        <select value={status} onChange={(e) => { const v = e.target.value as "todo" | "in_progress" | "done"; const prev = status; setStatus(v); void save({ status: v }, "status", () => setStatus(prev)); }} className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm">
          <option value="todo">To do</option>
          <option value="in_progress">In progress</option>
          <option value="done">Done</option>
        </select>
      </label>
      <label className="space-y-1.5">
        <span className="text-xs font-medium text-muted uppercase tracking-wide">Priority {saving === "priority" && <Loader2 size={11} className="inline animate-spin" />}</span>
        <select value={priority} onChange={(e) => { const v = e.target.value as "" | "low" | "medium" | "high"; const prev = priority; setPriority(v); void save({ priority: (v || null) as "low" | "medium" | "high" | null }, "priority", () => setPriority(prev)); }} className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm">
          <option value="">None</option>
          <option value="low">Low</option>
          <option value="medium">Medium</option>
          <option value="high">High</option>
        </select>
      </label>
      <label className="space-y-1.5">
        <span className="text-xs font-medium text-muted uppercase tracking-wide">Assignee {saving === "assignee" && <Loader2 size={11} className="inline animate-spin" />}</span>
        <select value={assigneeId} onChange={(e) => { const v = e.target.value; const prev = assigneeId; setAssigneeId(v); void save({ assignee_id: v || null }, "assignee", () => setAssigneeId(prev)); }} className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm">
          <option value="">Unassigned</option>
          {members.map((m) => <option key={m.id} value={m.id}>{m.display_name || m.email}</option>)}
        </select>
      </label>
      <label className="space-y-1.5">
        <span className="text-xs font-medium text-muted uppercase tracking-wide">Tab {saving === "track" && <Loader2 size={11} className="inline animate-spin" />}</span>
        <select value={track} onChange={(e) => { const v = e.target.value as "developer" | "devops"; const prev = track; setTrack(v); void save({ track: v }, "track", () => setTrack(prev)); }} className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm">
          <option value="developer">Developer</option>
          <option value="devops">DevOps</option>
        </select>
      </label>
    </div>
  );
}
