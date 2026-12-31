"use client";

import { useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Loader2 } from "lucide-react";
import { cn, checklistProgress, normalizeSections } from "@/lib/utils";
import type { TaskSection } from "@/lib/types";
import { updateTaskSections } from "@/app/(app)/tasks/actions";
import { useToast } from "@/components/toast";

export function TaskSections({
  taskId,
  projectId,
  initialSections,
  canManage,
}: {
  taskId: string;
  projectId: string;
  initialSections: TaskSection[];
  canManage: boolean;
}) {
  const { toast } = useToast();
  const [sections, setSections] = useState<TaskSection[]>(normalizeSections(initialSections));
  const [saving, setSaving] = useState(false);
  const queue = useRef(Promise.resolve());
  const latest = useRef(sections);
  useEffect(() => { latest.current = sections; }, [sections]);
  useEffect(() => { setSections(normalizeSections(initialSections)); }, [initialSections]);

  function toggle(sectionIndex: number, itemIndex: number) {
    if (!canManage) return;
    const before = latest.current;
    const next = normalizeSections(before).map((s) => ({ ...s, checklist: s.checklist.map((c) => ({ ...c })) }));
    const item = next[sectionIndex]?.checklist[itemIndex];
    if (!item) return;
    item.done = !item.done;
    setSections(next);
    setSaving(true);
    const run = queue.current.then(async () => {
      const res = await updateTaskSections({ taskId, projectId, sections: next });
      if (!res.ok) {
        setSections(before);
        toast(res.error || "Could not update checklist. Rolled back.", "error");
      }
    }).finally(() => {
      if (queue.current === run) setSaving(false);
    });
    queue.current = run;
  }

  const progress = checklistProgress(sections);

  return (
    <div>
      <div className="flex items-center justify-between gap-4 mb-5">
        <div>
          <h2 className="text-lg font-semibold text-foreground">Sections</h2>
          <p className="text-sm text-muted">Task details and implementation notes.</p>
        </div>
        <div className="flex items-center gap-3">
          {saving && <span className="inline-flex items-center gap-1.5 text-xs text-muted"><Loader2 size={12} className="animate-spin" />Saving</span>}
          {progress.total > 0 && (
            <div className="text-right">
              <p className="text-sm font-medium text-foreground">{progress.percent}% complete</p>
              <p className="text-xs text-muted">{progress.done} of {progress.total} checklist items done</p>
            </div>
          )}
        </div>
      </div>

      {progress.total > 0 && (
        <div className="mb-6 h-2 w-full overflow-hidden rounded-full bg-surface-muted border border-border/60">
          <div className="h-full rounded-full bg-accent transition-all" style={{ width: `${progress.percent}%` }} />
        </div>
      )}

      {sections.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border px-4 py-10 text-center text-sm text-muted">No sections yet.</div>
      ) : (
        <div className="space-y-6">
          {sections.map((section, si) => (
            <section key={si} className="rounded-xl border border-border bg-background p-5">
              <h3 className="text-base font-semibold text-foreground">{section.heading}</h3>
              {section.description && (
                <div className="markdown mt-3 text-sm">
                  <ReactMarkdown remarkPlugins={[remarkGfm]}>{section.description}</ReactMarkdown>
                </div>
              )}
              {section.checklist && section.checklist.length > 0 && (
                <div className="mt-4 space-y-2">
                  {section.checklist.map((item, ci) => (
                    <label key={ci} className="flex items-start gap-3 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={item.done}
                        disabled={!canManage}
                        onChange={() => toggle(si, ci)}
                        className="mt-0.5 h-4 w-4 rounded border-border accent-[var(--accent)]"
                      />
                      <span className={cn("text-sm", item.done ? "text-muted line-through" : "text-foreground")}>{item.text}</span>
                    </label>
                  ))}
                </div>
              )}
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
