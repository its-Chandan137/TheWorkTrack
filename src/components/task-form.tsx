"use client";

import { useState } from "react";
import { Plus, Trash2, GripVertical } from "lucide-react";
import type { Profile, Task, TaskSection } from "@/lib/types";

type Props = {
  action: (formData: FormData) => void | Promise<void>;
  projectId: string;
  task?: Task;
  members: Pick<Profile, "id" | "display_name" | "email">[];
  submitLabel: string;
  initialTrack?: "developer" | "devops";
};

type EditableSection = {
  heading: string;
  description: string;
  checklist: { text: string; done: boolean }[];
};

function toEditableSections(sections: TaskSection[] | undefined): EditableSection[] {
  return (sections ?? []).map((s) => ({
    heading: s.heading ?? "",
    description: s.description ?? "",
    checklist: (s.checklist ?? []).map((c) => ({ text: c.text ?? "", done: !!c.done })),
  }));
}

export function TaskForm({ action, projectId, task, members, submitLabel, initialTrack }: Props) {
  const trackDefault = task?.track ?? initialTrack ?? "developer";
  const [sections, setSections] = useState<EditableSection[]>(
    toEditableSections(task?.sections)
  );

  function addSection() {
    setSections((prev) => [...prev, { heading: "", description: "", checklist: [] }]);
  }

  function removeSection(index: number) {
    setSections((prev) => prev.filter((_, i) => i !== index));
  }

  function updateSection(index: number, patch: Partial<EditableSection>) {
    setSections((prev) => prev.map((s, i) => (i === index ? { ...s, ...patch } : s)));
  }

  function addChecklistItem(sectionIndex: number) {
    setSections((prev) =>
      prev.map((s, i) =>
        i === sectionIndex ? { ...s, checklist: [...s.checklist, { text: "", done: false }] } : s
      )
    );
  }

  function updateChecklistItem(sectionIndex: number, itemIndex: number, text: string) {
    setSections((prev) =>
      prev.map((s, i) => {
        if (i !== sectionIndex) return s;
        const checklist = s.checklist.map((c, ci) => (ci === itemIndex ? { ...c, text } : c));
        return { ...s, checklist };
      })
    );
  }

  function removeChecklistItem(sectionIndex: number, itemIndex: number) {
    setSections((prev) =>
      prev.map((s, i) => {
        if (i !== sectionIndex) return s;
        return { ...s, checklist: s.checklist.filter((_, ci) => ci !== itemIndex) };
      })
    );
  }

  // Clean out empty checklist items on submit? we'll keep as-is but filter empties in action if desired.
  const sectionsJson = JSON.stringify(sections);

  return (
    <form action={action} className="space-y-6">
      <input type="hidden" name="project_id" value={projectId} />
      {task && <input type="hidden" name="id" value={task.id} />}
      <input type="hidden" name="sections_json" value={sectionsJson} />

      <div className="rounded-2xl border border-border bg-surface p-6 shadow-soft space-y-5">
        <div>
          <label htmlFor="title" className="block text-sm font-medium text-foreground mb-1.5">
            Title <span className="text-red-500">*</span>
          </label>
          <input
            id="title"
            name="title"
            required
            defaultValue={task?.title ?? ""}
            className="w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm text-foreground outline-none focus:ring-2 focus:ring-accent/30 focus:border-accent"
            placeholder="Task title"
          />
        </div>

        <div>
          <label htmlFor="summary" className="block text-sm font-medium text-foreground mb-1.5">
            Summary
          </label>
          <textarea
            id="summary"
            name="summary"
            rows={3}
            defaultValue={task?.summary ?? ""}
            className="w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm text-foreground outline-none focus:ring-2 focus:ring-accent/30 focus:border-accent resize-y"
            placeholder="Brief summary of the task"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <div>
            <label htmlFor="track" className="block text-sm font-medium text-foreground mb-1.5">
              Tab
            </label>
            <select
              id="track"
              name="track"
              defaultValue={trackDefault}
              className="w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm text-foreground outline-none focus:ring-2 focus:ring-accent/30 focus:border-accent"
            >
              <option value="developer">Developer</option>
              <option value="devops">DevOps</option>
            </select>
          </div>
          <div>
            <label htmlFor="status" className="block text-sm font-medium text-foreground mb-1.5">
              Status
            </label>
            <select
              id="status"
              name="status"
              defaultValue={task?.status ?? "todo"}
              className="w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm text-foreground outline-none focus:ring-2 focus:ring-accent/30 focus:border-accent"
            >
              <option value="todo">To do</option>
              <option value="in_progress">In progress</option>
              <option value="done">Done</option>
            </select>
          </div>
          <div>
            <label htmlFor="priority" className="block text-sm font-medium text-foreground mb-1.5">
              Priority
            </label>
            <select
              id="priority"
              name="priority"
              defaultValue={task?.priority ?? ""}
              className="w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm text-foreground outline-none focus:ring-2 focus:ring-accent/30 focus:border-accent"
            >
              <option value="">None</option>
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
            </select>
          </div>
          <div>
            <label htmlFor="due_date" className="block text-sm font-medium text-foreground mb-1.5">
              Due date
            </label>
            <input
              id="due_date"
              name="due_date"
              type="date"
              defaultValue={task?.due_date ?? ""}
              className="w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm text-foreground outline-none focus:ring-2 focus:ring-accent/30 focus:border-accent"
            />
          </div>
          <div>
            <label htmlFor="assignee_id" className="block text-sm font-medium text-foreground mb-1.5">
              Assignee
            </label>
            <select
              id="assignee_id"
              name="assignee_id"
              defaultValue={task?.assignee_id ?? ""}
              className="w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm text-foreground outline-none focus:ring-2 focus:ring-accent/30 focus:border-accent"
            >
              <option value="">Unassigned</option>
              {members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.display_name || m.email}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-border bg-surface p-6 shadow-soft">
        <div className="flex items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="text-base font-semibold text-foreground">Sections</h2>
            <p className="text-sm text-muted">Add structured details, markdown notes, and checklists.</p>
          </div>
          <button
            type="button"
            onClick={addSection}
            className="inline-flex items-center gap-2 rounded-lg border border-border bg-background px-3 py-2 text-sm font-medium text-foreground hover:bg-surface-muted"
          >
            <Plus size={15} />
            Add section
          </button>
        </div>

        {sections.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border px-4 py-8 text-center text-sm text-muted">
            No sections yet. Add a section for implementation details, API notes, or checklists.
          </div>
        ) : (
          <div className="space-y-4">
            {sections.map((section, si) => (
              <div key={si} className="rounded-xl border border-border bg-background p-4 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2 text-sm font-medium text-muted">
                    <GripVertical size={15} />
                    Section {si + 1}
                  </div>
                  <button
                    type="button"
                    onClick={() => removeSection(si)}
                    className="inline-flex items-center gap-1.5 rounded-md px-2 py-1.5 text-xs text-muted hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/20"
                  >
                    <Trash2 size={14} />
                    Remove
                  </button>
                </div>

                <div>
                  <label className="block text-sm font-medium text-foreground mb-1.5">
                    Heading <span className="text-red-500">*</span>
                  </label>
                  <input
                    value={section.heading}
                    onChange={(e) => updateSection(si, { heading: e.target.value })}
                    required
                    className="w-full rounded-lg border border-border bg-surface px-3 py-2.5 text-sm text-foreground outline-none focus:ring-2 focus:ring-accent/30 focus:border-accent"
                    placeholder="e.g. API details"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-foreground mb-1.5">
                    Description (markdown)
                  </label>
                  <textarea
                    value={section.description}
                    onChange={(e) => updateSection(si, { description: e.target.value })}
                    rows={5}
                    className="w-full rounded-lg border border-border bg-surface px-3 py-2.5 text-sm text-foreground font-mono outline-none focus:ring-2 focus:ring-accent/30 focus:border-accent resize-y"
                    placeholder="Details, code snippets, payloads..."
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between gap-3 mb-2">
                    <label className="block text-sm font-medium text-foreground">Checklist</label>
                    <button
                      type="button"
                      onClick={() => addChecklistItem(si)}
                      className="inline-flex items-center gap-1.5 text-xs text-accent hover:underline"
                    >
                      <Plus size={13} />
                      Add item
                    </button>
                  </div>
                  {section.checklist.length === 0 ? (
                    <p className="text-xs text-muted">No checklist items.</p>
                  ) : (
                    <div className="space-y-2">
                      {section.checklist.map((item, ci) => (
                        <div key={ci} className="flex items-center gap-2">
                          <span className="h-4 w-4 rounded border border-border bg-surface shrink-0" />
                          <input
                            value={item.text}
                            onChange={(e) => updateChecklistItem(si, ci, e.target.value)}
                            className="flex-1 rounded-md border border-border bg-surface px-3 py-2 text-sm text-foreground outline-none focus:ring-2 focus:ring-accent/30 focus:border-accent"
                            placeholder="Checklist item"
                          />
                          <button
                            type="button"
                            onClick={() => removeChecklistItem(si, ci)}
                            className="p-2 text-muted hover:text-red-600"
                            aria-label="Remove item"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="flex items-center gap-3">
        <button
          type="submit"
          className="rounded-lg bg-accent px-4 py-2.5 text-sm font-medium text-white hover:opacity-90 transition-opacity"
        >
          {submitLabel}
        </button>
      </div>
    </form>
  );
}
