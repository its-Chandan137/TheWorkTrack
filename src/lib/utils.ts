import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import type { TaskSection } from "./types";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatDate(date: string | null | undefined): string {
  if (!date) return "—";
  // date may be YYYY-MM-DD or ISO
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return date;
  return d.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export function isOverdue(dueDate: string | null, status: string): boolean {
  if (!dueDate || status === "done") return false;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const due = new Date(dueDate + "T00:00:00");
  return due < today;
}

export function checklistProgress(sections: TaskSection[] | null | undefined): {
  done: number;
  total: number;
  percent: number;
} {
  const items = (sections ?? []).flatMap((s) => s.checklist ?? []);
  const total = items.length;
  const done = items.filter((i) => i.done).length;
  return { done, total, percent: total === 0 ? 0 : Math.round((done / total) * 100) };
}

export function normalizeSections(input: unknown): TaskSection[] {
  if (!Array.isArray(input)) return [];
  return input.map((s) => {
    const section = (s ?? {}) as Record<string, unknown>;
    const heading = typeof section.heading === "string" ? section.heading : "Untitled";
    const description = typeof section.description === "string" ? section.description : "";
    const rawChecklist = Array.isArray(section.checklist) ? section.checklist : [];
    const checklist = rawChecklist.map((item) => {
      if (typeof item === "string") return { text: item, done: false };
      if (item && typeof item === "object") {
        const obj = item as Record<string, unknown>;
        return {
          text: typeof obj.text === "string" ? obj.text : String(obj.text ?? ""),
          done: Boolean(obj.done),
        };
      }
      return { text: String(item), done: false };
    });
    return { heading, description, checklist };
  });
}
