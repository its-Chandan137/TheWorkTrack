"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Plus, Upload, Search, X, Calendar, ChevronRight, Circle, CheckCircle2, Clock, ArrowRightLeft, MessageSquare, Pencil, Loader2,
} from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { cn, checklistProgress, formatDate, isOverdue, normalizeSections } from "@/lib/utils";
import type { Task, TaskSection, TaskTrack } from "@/lib/types";
import { updateTaskFields, updateTaskSections, addCommentAction, deleteCommentAction } from "@/app/(app)/tasks/actions";
import { useToast } from "@/components/toast";

type Member = { id: string; display_name: string | null; email: string };
type Filters = { q: string; status: string; priority: string; assignee: string };

const statusMeta: Record<string, { label: string; dot: string }> = {
  todo: { label: "To do", dot: "bg-slate-400" },
  in_progress: { label: "In progress", dot: "bg-blue-500" },
  done: { label: "Done", dot: "bg-emerald-500" },
};
const priorityMeta: Record<string, { label: string; className: string }> = {
  high: { label: "High", className: "text-rose-600 dark:text-rose-400" },
  medium: { label: "Medium", className: "text-amber-600 dark:text-amber-400" },
  low: { label: "Low", className: "text-sky-600 dark:text-sky-400" },
};

export function ProjectBoard({
  projectId,
  track,
  trackCounts,
  tasks: initialTasks,
  members,
  canManage,
  currentUserId,
  initialSelectedTaskId,
  filters,
}: {
  projectId: string;
  projectName: string;
  track: TaskTrack;
  trackCounts: { developer: number; devops: number };
  tasks: Task[];
  members: Member[];
  canManage: boolean;
  currentUserId: string;
  initialSelectedTaskId: string | null;
  filters: Filters;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { toast } = useToast();

  const [tasks, setTasks] = useState<Task[]>(initialTasks);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(initialSelectedTaskId);
  const [savingIds, setSavingIds] = useState<Record<string, boolean>>({});
  const [panelLoading, setPanelLoading] = useState(false);
  type CommentRow = { id: string; task_id: string; user_id: string; body: string; created_at: string; author?: { id: string; display_name: string | null; email: string } | null };
  const [comments, setComments] = useState<CommentRow[]>([]);
  const [commentBody, setCommentBody] = useState("");
  const [commentPending, setCommentPending] = useState(false);
  const [qLocal, setQLocal] = useState(filters.q);

  // Keep local state in sync when server sends new data (navigation/filter/tab change).
  // Don't clobber in-flight optimistic updates.
  const pendingCount = useRef(0);
  useEffect(() => {
    if (pendingCount.current === 0) setTasks(initialTasks);
  }, [initialTasks]);
  useEffect(() => { setSelectedTaskId(initialSelectedTaskId); }, [initialSelectedTaskId]);
  useEffect(() => { setQLocal(filters.q); }, [filters.q]);
  useEffect(() => {
    const t = window.setTimeout(() => {
      if (qLocal !== filters.q) updateUrl({ q: qLocal || null });
    }, 300);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [qLocal]);

  // Serialize section updates per task to avoid out-of-order overwrites.
  const sectionQueues = useRef<Record<string, Promise<void>>>({});
  const tasksRef = useRef(tasks);
  useEffect(() => { tasksRef.current = tasks; }, [tasks]);

  const selectedTask = useMemo(() => tasks.find((t) => t.id === selectedTaskId) ?? null, [tasks, selectedTaskId]);

  function updateUrl(next: Record<string, string | null>, mode: "replace" | "push" = "replace") {
    const sp = new URLSearchParams(searchParams?.toString() ?? "");
    for (const [k, v] of Object.entries(next)) {
      if (v === null || v === "") sp.delete(k);
      else sp.set(k, v);
    }
    const qs = sp.toString();
    const url = qs ? `${pathname}?${qs}` : pathname;
    if (mode === "push") router.push(url);
    else router.replace(url);
  }

  function setFilter(name: keyof Filters, value: string) {
    updateUrl({ [name]: value || null, task: selectedTaskId });
  }

  function openTask(taskId: string) {
    setSelectedTaskId(taskId);
    updateUrl({ task: taskId });
  }
  function closeTask() {
    setSelectedTaskId(null);
    updateUrl({ task: null });
  }

  function markSaving(taskId: string, saving: boolean) {
    setSavingIds((prev) => {
      const was = !!prev[taskId];
      if (was === saving) return prev;
      pendingCount.current = Math.max(0, pendingCount.current + (saving ? 1 : -1));
      return { ...prev, [taskId]: saving };
    });
  }

  async function patchTask(taskId: string, patch: Partial<Task>, serverPatch: { status?: "todo" | "in_progress" | "done"; priority?: "low" | "medium" | "high" | null; assignee_id?: string | null; track?: "developer" | "devops"; title?: string }) {
    const before = tasksRef.current;
    setTasks((prev) => prev.map((t) => (t.id === taskId ? { ...t, ...patch } : t)));
    markSaving(taskId, true);
    const res = await updateTaskFields({ taskId, projectId, patch: serverPatch });
    markSaving(taskId, false);
    if (!res.ok) {
      setTasks(before);
      toast(res.error || "Update failed. Rolled back.", "error");
    }
  }

  function onInlineStatus(taskId: string, status: Task["status"]) {
    void patchTask(taskId, { status }, { status });
  }
  function onInlinePriority(taskId: string, priority: string) {
    const p = (priority || null) as Task["priority"] | null;
    void patchTask(taskId, { priority: p }, { priority: p });
  }
  function onInlineAssignee(taskId: string, assigneeId: string) {
    const member = members.find((m) => m.id === assigneeId) || null;
    void patchTask(taskId, { assignee_id: assigneeId || null, assignee: member as unknown as Task["assignee"] }, { assignee_id: assigneeId || null });
  }
  function onMoveTrack(task: Task) {
    const nextTrack: TaskTrack = task.track === "devops" ? "developer" : "devops";
    const before = tasksRef.current;
    // Optimistic: remove from current tab list.
    setTasks((prev) => prev.filter((t) => t.id !== task.id));
    if (selectedTaskId === task.id) closeTask();
    markSaving(task.id, true);
    void (async () => {
      const res = await updateTaskFields({ taskId: task.id, projectId, patch: { track: nextTrack } });
      markSaving(task.id, false);
      if (!res.ok) {
        setTasks(before);
        toast(res.error || "Could not move task.", "error");
      } else {
        toast(`Moved to ${nextTrack === "devops" ? "DevOps" : "Developer"}.`, "success");
        router.refresh();
      }
    })();
  }

  function toggleChecklist(taskId: string, sectionIndex: number, itemIndex: number) {
    if (!canManage) return;
    const before = tasksRef.current;
    const nextTasks = before.map((t) => {
      if (t.id !== taskId) return t;
      const sections = normalizeSections(t.sections).map((s) => ({ ...s, checklist: s.checklist.map((c) => ({ ...c })) }));
      const item = sections[sectionIndex]?.checklist[itemIndex];
      if (!item) return t;
      item.done = !item.done;
      return { ...t, sections };
    });
    setTasks(nextTasks);
    markSaving(taskId, true);

    const updated = nextTasks.find((t) => t.id === taskId);
    const sections = (updated?.sections ?? []) as TaskSection[];

    // Serialize per task so rapid clicks apply in order and last write wins with full state.
    const prev = sectionQueues.current[taskId] ?? Promise.resolve();
    const run = prev.then(async () => {
      const res = await updateTaskSections({ taskId, projectId, sections });
      if (!res.ok) {
        setTasks(tasksRef.current.map((t) => (t.id === taskId ? (before.find((b) => b.id === taskId) ?? t) : t)));
        toast(res.error || "Could not update checklist.", "error");
      }
    }).finally(() => {
      // only clear saving if this is the last queued op
      if (sectionQueues.current[taskId] === run) markSaving(taskId, false);
    });
    sectionQueues.current[taskId] = run;
  }

  // Load comments when selected task changes.
  useEffect(() => {
    let cancelled = false;
    async function load() {
      if (!selectedTaskId) { setComments([]); return; }
      setPanelLoading(true);
      try {
        const res = await fetch(`/api/tasks/${selectedTaskId}/comments`, { cache: "no-store" });
        if (!res.ok) throw new Error("fail");
        const data = await res.json();
        if (!cancelled) setComments(data.comments ?? []);
      } catch {
        if (!cancelled) setComments([]);
      } finally {
        if (!cancelled) setPanelLoading(false);
      }
    }
    void load();
    return () => { cancelled = true; };
  }, [selectedTaskId]);

  async function submitComment() {
    const body = commentBody.trim();
    if (!selectedTask || !body || commentPending) return;
    setCommentPending(true);
    const tempId = `temp-${Date.now()}`;
    const optimistic = { id: tempId, task_id: selectedTask.id, user_id: currentUserId, body, created_at: new Date().toISOString(), author: { id: currentUserId, display_name: "You", email: "" } };
    setComments((prev) => [...prev, optimistic]);
    setCommentBody("");
    const res = await addCommentAction({ taskId: selectedTask.id, body });
    setCommentPending(false);
    if (!res.ok) {
      setComments((prev) => prev.filter((c) => c.id !== tempId));
      setCommentBody(body);
      toast(res.error || "Could not post comment.", "error");
      return;
    }
    setComments((prev) => prev.map((c) => (c.id === tempId ? { ...c, id: res.id ?? c.id, created_at: res.created_at ?? c.created_at } : c)));
  }

  async function removeComment(commentId: string) {
    if (!selectedTask) return;
    const before = comments;
    setComments((prev) => prev.filter((c) => c.id !== commentId));
    const res = await deleteCommentAction({ commentId, taskId: selectedTask.id });
    if (!res.ok) {
      setComments(before);
      toast(res.error || "Could not delete comment.", "error");
    }
  }

  const grouped = useMemo(() => {
    const g: Record<string, Task[]> = { todo: [], in_progress: [], done: [] };
    for (const t of tasks) (g[t.status] ?? g.todo).push(t);
    return g;
  }, [tasks]);

  const visibleCount = tasks.length;

  return (
    <div className="space-y-3">
      {/* Tabs */}
      <div className="flex items-center justify-between gap-3 border-b border-border">
        <div className="flex items-center gap-1">
          {(["developer", "devops"] as const).map((t) => {
            const active = track === t;
            return (
              <Link
                key={t}
                href={`${pathname}?${new URLSearchParams({ ...Object.fromEntries(searchParams?.entries() ?? []), track: t, task: "" }).toString()}`.replace(/task=&?/, "").replace(/&$/, "")}
                className={cn(
                  "inline-flex items-center gap-2 border-b-2 px-3 py-2 text-sm font-medium transition-colors -mb-px",
                  active ? "border-accent text-foreground" : "border-transparent text-muted hover:text-foreground"
                )}
              >
                {t === "developer" ? "Developer" : "DevOps"}
                <span className={cn("rounded-full px-1.5 py-0.5 text-[10px] leading-none", active ? "bg-accent/10 text-accent" : "bg-surface-muted text-muted")}>
                  {trackCounts[t]}
                </span>
              </Link>
            );
          })}
        </div>
        {canManage && (
          <div className="flex items-center gap-2 pb-1">
            <Link
              href={`/projects/${projectId}/tasks/import?track=${track}`}
              className="inline-flex h-8 items-center gap-1.5 rounded-md bg-accent px-3 text-xs font-medium text-white hover:opacity-90"
            >
              <Upload size={13} />
              Import JSON
            </Link>
            <Link
              href={`/projects/${projectId}/tasks/new?track=${track}`}
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-surface px-3 text-xs font-medium text-foreground hover:bg-surface-muted"
            >
              <Plus size={13} />
              New task
            </Link>
          </div>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative">
          <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted" />
          <input
            value={qLocal}
            placeholder="Filter tasks..."
            onChange={(e) => setQLocal(e.target.value)}
            className="h-8 w-[220px] rounded-md border border-border bg-surface pl-8 pr-3 text-xs text-foreground outline-none focus:border-accent focus:ring-2 focus:ring-accent/20"
          />
        </div>
        <select value={filters.status} onChange={(e) => setFilter("status", e.target.value)} className="h-8 rounded-md border border-border bg-surface px-2.5 text-xs text-foreground outline-none focus:border-accent">
          <option value="">All statuses</option>
          <option value="todo">To do</option>
          <option value="in_progress">In progress</option>
          <option value="done">Done</option>
        </select>
        <select value={filters.priority} onChange={(e) => setFilter("priority", e.target.value)} className="h-8 rounded-md border border-border bg-surface px-2.5 text-xs text-foreground outline-none focus:border-accent">
          <option value="">All priorities</option>
          <option value="high">High</option>
          <option value="medium">Medium</option>
          <option value="low">Low</option>
        </select>
        <select value={filters.assignee} onChange={(e) => setFilter("assignee", e.target.value)} className="h-8 rounded-md border border-border bg-surface px-2.5 text-xs text-foreground outline-none focus:border-accent max-w-[180px]">
          <option value="">All assignees</option>
          <option value="unassigned">Unassigned</option>
          {members.map((m) => <option key={m.id} value={m.id}>{m.display_name || m.email}</option>)}
        </select>
        {(filters.q || filters.status || filters.priority || filters.assignee) && (
          <button onClick={() => updateUrl({ q: null, status: null, priority: null, assignee: null })} className="inline-flex h-8 items-center gap-1 rounded-md px-2 text-xs text-muted hover:text-foreground hover:bg-surface-muted">
            <X size={13} /> Clear
          </button>
        )}
        <span className="ml-auto text-xs text-muted">{visibleCount} {visibleCount === 1 ? "task" : "tasks"}</span>
      </div>

      <div className={cn("grid gap-4", selectedTask ? "lg:grid-cols-[minmax(0,1fr)_420px]" : "grid-cols-1")}>
        {/* Task list */}
        <div className="min-w-0 rounded-xl border border-border bg-surface overflow-hidden">
          {(["todo", "in_progress", "done"] as const).map((status) => {
            const group = grouped[status] ?? [];
            return (
              <div key={status} className="border-b border-border last:border-b-0">
                <div className="flex items-center gap-2 bg-surface-muted/50 px-3 py-2 text-xs font-medium text-muted">
                  <span className={cn("h-2 w-2 rounded-full", statusMeta[status].dot)} />
                  <span>{statusMeta[status].label}</span>
                  <span className="text-muted/70">{group.length}</span>
                </div>
                {group.length === 0 ? (
                  <div className="px-3 py-3 text-xs text-muted/70">No tasks</div>
                ) : (
                  <ul className="divide-y divide-border/70">
                    {group.map((task) => {
                      const progress = checklistProgress(task.sections as TaskSection[]);
                      const overdue = isOverdue(task.due_date, task.status);
                      const saving = !!savingIds[task.id];
                      const selected = selectedTaskId === task.id;
                      const assignee = task.assignee as Member | null;
                      return (
                        <li key={task.id} className={cn("group flex items-center gap-2 px-3 py-2 hover:bg-surface-muted/40 transition-colors", selected && "bg-accent/5")}>
                          <button
                            type="button"
                            onClick={() => onInlineStatus(task.id, task.status === "done" ? "todo" : "done")}
                            disabled={!canManage || saving}
                            className={cn("shrink-0 text-muted hover:text-foreground disabled:opacity-50", task.status === "done" && "text-emerald-600")}
                            title={task.status === "done" ? "Mark as to do" : "Mark as done"}
                          >
                            {task.status === "done" ? <CheckCircle2 size={16} /> : <Circle size={16} />}
                          </button>

                          <button type="button" onClick={() => openTask(task.id)} className="min-w-0 flex-1 text-left">
                            <div className="flex items-center gap-2 min-w-0">
                              <span className={cn("truncate text-[13px] text-foreground", task.status === "done" && "text-muted line-through")}>{task.title}</span>
                              {saving && <Loader2 size={12} className="shrink-0 animate-spin text-muted" />}
                            </div>
                            <div className="mt-0.5 flex items-center gap-3 text-[11px] text-muted">
                              {task.priority && <span className={cn("capitalize", priorityMeta[task.priority]?.className)}>{task.priority}</span>}
                              {task.due_date && <span className={cn("inline-flex items-center gap-1", overdue && "text-red-600 dark:text-red-400")}><Calendar size={11} />{formatDate(task.due_date)}</span>}
                              {progress.total > 0 && <span>{progress.done}/{progress.total}</span>}
                              {assignee && <span className="truncate max-w-[140px]">{assignee.display_name || assignee.email}</span>}
                            </div>
                          </button>

                          {canManage ? (
                            <div className="hidden sm:flex items-center gap-1.5 shrink-0" onClick={(e) => e.stopPropagation()}>
                              <select
                                value={task.status}
                                onChange={(e) => onInlineStatus(task.id, e.target.value as Task["status"])}
                                className="h-7 rounded border border-transparent bg-transparent px-1.5 text-[11px] text-muted hover:border-border hover:bg-background focus:border-border focus:bg-background outline-none"
                                aria-label="Status"
                              >
                                <option value="todo">To do</option>
                                <option value="in_progress">In progress</option>
                                <option value="done">Done</option>
                              </select>
                              <select
                                value={task.priority ?? ""}
                                onChange={(e) => onInlinePriority(task.id, e.target.value)}
                                className="h-7 rounded border border-transparent bg-transparent px-1.5 text-[11px] text-muted hover:border-border hover:bg-background focus:border-border focus:bg-background outline-none"
                                aria-label="Priority"
                              >
                                <option value="">No priority</option>
                                <option value="high">High</option>
                                <option value="medium">Medium</option>
                                <option value="low">Low</option>
                              </select>
                              <select
                                value={task.assignee_id ?? ""}
                                onChange={(e) => onInlineAssignee(task.id, e.target.value)}
                                className="h-7 w-[120px] rounded border border-transparent bg-transparent px-1.5 text-[11px] text-muted hover:border-border hover:bg-background focus:border-border focus:bg-background outline-none"
                                aria-label="Assignee"
                              >
                                <option value="">Unassigned</option>
                                {members.map((m) => <option key={m.id} value={m.id}>{m.display_name || m.email}</option>)}
                              </select>
                            </div>
                          ) : (
                            <span className="hidden sm:inline text-[11px] text-muted capitalize">{statusMeta[task.status]?.label}</span>
                          )}

                          <ChevronRight size={14} className="shrink-0 text-muted/50" />
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            );
          })}
          {tasks.length === 0 && (
            <div className="px-6 py-14 text-center">
              <p className="text-sm font-medium text-foreground">No tasks in {track === "devops" ? "DevOps" : "Developer"}</p>
              <p className="mt-1 text-xs text-muted">{canManage ? "Create a task or import JSON for this tab." : "Tasks added to this tab will appear here."}</p>
            </div>
          )}
        </div>

        {/* Side panel */}
        {selectedTask && (
          <aside className="rounded-xl border border-border bg-surface overflow-hidden lg:sticky lg:top-4 lg:self-start">
            <div className="flex items-start justify-between gap-3 border-b border-border px-4 py-3">
              <div className="min-w-0">
                <p className="text-[11px] uppercase tracking-wide text-muted">{track === "devops" ? "DevOps" : "Developer"} task</p>
                <h2 className="mt-0.5 text-sm font-semibold text-foreground leading-snug">{selectedTask.title}</h2>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                {canManage && (
                  <Link href={`/tasks/${selectedTask.id}/edit`} className="inline-flex h-7 w-7 items-center justify-center rounded-md text-muted hover:bg-surface-muted hover:text-foreground" title="Edit task">
                    <Pencil size={14} />
                  </Link>
                )}
                <button onClick={closeTask} className="inline-flex h-7 w-7 items-center justify-center rounded-md text-muted hover:bg-surface-muted hover:text-foreground" aria-label="Close panel">
                  <X size={15} />
                </button>
              </div>
            </div>

            <div className="max-h-[calc(100vh-10rem)] overflow-y-auto p-4 space-y-4">
              {selectedTask.summary && <p className="text-sm text-muted whitespace-pre-wrap">{selectedTask.summary}</p>}

              <div className="grid grid-cols-2 gap-3 text-xs">
                <label className="space-y-1">
                  <span className="text-muted">Status</span>
                  <select value={selectedTask.status} disabled={!canManage} onChange={(e) => onInlineStatus(selectedTask.id, e.target.value as Task["status"])} className="w-full h-8 rounded-md border border-border bg-background px-2 text-xs text-foreground disabled:opacity-70">
                    <option value="todo">To do</option>
                    <option value="in_progress">In progress</option>
                    <option value="done">Done</option>
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="text-muted">Priority</span>
                  <select value={selectedTask.priority ?? ""} disabled={!canManage} onChange={(e) => onInlinePriority(selectedTask.id, e.target.value)} className="w-full h-8 rounded-md border border-border bg-background px-2 text-xs text-foreground disabled:opacity-70">
                    <option value="">None</option>
                    <option value="high">High</option>
                    <option value="medium">Medium</option>
                    <option value="low">Low</option>
                  </select>
                </label>
                <label className="space-y-1 col-span-2">
                  <span className="text-muted">Assignee</span>
                  <select value={selectedTask.assignee_id ?? ""} disabled={!canManage} onChange={(e) => onInlineAssignee(selectedTask.id, e.target.value)} className="w-full h-8 rounded-md border border-border bg-background px-2 text-xs text-foreground disabled:opacity-70">
                    <option value="">Unassigned</option>
                    {members.map((m) => <option key={m.id} value={m.id}>{m.display_name || m.email}</option>)}
                  </select>
                </label>
              </div>

              <div className="flex flex-wrap items-center gap-3 text-[11px] text-muted">
                {selectedTask.due_date && <span className={cn("inline-flex items-center gap-1", isOverdue(selectedTask.due_date, selectedTask.status) && "text-red-600 dark:text-red-400")}><Calendar size={12} />Due {formatDate(selectedTask.due_date)}</span>}
                <span className="inline-flex items-center gap-1"><Clock size={12} />Created {formatDate(selectedTask.created_at)}</span>
              </div>

              {canManage && (
                <button
                  type="button"
                  onClick={() => onMoveTrack(selectedTask)}
                  className="inline-flex items-center gap-1.5 rounded-md border border-border px-2.5 py-1.5 text-xs text-muted hover:text-foreground hover:bg-surface-muted"
                >
                  <ArrowRightLeft size={13} />
                  Move to {selectedTask.track === "devops" ? "Developer" : "DevOps"}
                </button>
              )}

              {/* Sections / checklist */}
              <div className="space-y-3 border-t border-border pt-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-muted">Sections</h3>
                  {(() => { const p = checklistProgress(selectedTask.sections as TaskSection[]); return p.total > 0 ? <span className="text-[11px] text-muted">{p.percent}% ({p.done}/{p.total})</span> : null; })()}
                </div>
                {normalizeSections(selectedTask.sections).length === 0 ? (
                  <p className="text-xs text-muted">No sections.</p>
                ) : (
                  normalizeSections(selectedTask.sections).map((section, si) => (
                    <div key={si} className="rounded-lg border border-border bg-background p-3">
                      <p className="text-sm font-medium text-foreground">{section.heading}</p>
                      {section.description && (
                        <div className="markdown mt-2 text-xs text-muted">
                          <ReactMarkdown remarkPlugins={[remarkGfm]}>{section.description}</ReactMarkdown>
                        </div>
                      )}
                      {section.checklist.length > 0 && (
                        <div className="mt-3 space-y-1.5">
                          {section.checklist.map((item, ci) => (
                            <label key={ci} className="flex items-start gap-2 text-xs cursor-pointer">
                              <input
                                type="checkbox"
                                checked={item.done}
                                disabled={!canManage}
                                onChange={() => toggleChecklist(selectedTask.id, si, ci)}
                                className="mt-0.5 h-3.5 w-3.5 rounded border-border accent-[var(--accent)]"
                              />
                              <span className={cn(item.done ? "text-muted line-through" : "text-foreground")}>{item.text}</span>
                            </label>
                          ))}
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>

              {/* Comments */}
              <div className="space-y-3 border-t border-border pt-4">
                <div className="flex items-center gap-2">
                  <MessageSquare size={14} className="text-muted" />
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-muted">Comments</h3>
                  <span className="text-[11px] text-muted">{comments.length}</span>
                  {panelLoading && <Loader2 size={12} className="animate-spin text-muted" />}
                </div>
                <div className="space-y-2">
                  {comments.map((c) => {
                    const author = c.author;
                    const canDelete = c.user_id === currentUserId;
                    return (
                      <div key={c.id} className="rounded-lg border border-border bg-background p-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-medium text-foreground">{author?.display_name || author?.email || (c.user_id === currentUserId ? "You" : "User")}</span>
                          <div className="flex items-center gap-2">
                            <span className="text-[10px] text-muted">{formatDate(c.created_at)}</span>
                            {canDelete && <button onClick={() => void removeComment(c.id)} className="text-[10px] text-muted hover:text-red-600">Delete</button>}
                          </div>
                        </div>
                        <p className="mt-1 text-xs text-foreground whitespace-pre-wrap">{c.body}</p>
                      </div>
                    );
                  })}
                  {!panelLoading && comments.length === 0 && <p className="text-xs text-muted">No comments yet.</p>}
                </div>
                <div className="space-y-2">
                  <textarea
                    value={commentBody}
                    onChange={(e) => setCommentBody(e.target.value)}
                    rows={2}
                    placeholder="Write a comment..."
                    className="w-full rounded-md border border-border bg-background px-2.5 py-2 text-xs text-foreground outline-none focus:ring-2 focus:ring-accent/20 focus:border-accent resize-y"
                  />
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => void submitComment()}
                      disabled={commentPending || !commentBody.trim()}
                      className="inline-flex items-center gap-1.5 rounded-md bg-accent px-3 py-1.5 text-xs font-medium text-white hover:opacity-90 disabled:opacity-50"
                    >
                      {commentPending && <Loader2 size={12} className="animate-spin" />}
                      Comment
                    </button>
                  </div>
                </div>
              </div>

              <div className="border-t border-border pt-3 flex items-center justify-between">
                <Link href={`/tasks/${selectedTask.id}`} className="text-xs text-accent hover:underline">Open full page</Link>
                {canManage && <Link href={`/tasks/${selectedTask.id}/edit`} className="text-xs text-muted hover:text-foreground">Edit details</Link>}
              </div>
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}
