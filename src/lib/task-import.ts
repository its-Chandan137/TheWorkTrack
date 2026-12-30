import type { TaskImport, TaskPriority, TaskSection } from "./types";

export const TASK_IMPORT_TEMPLATE = `{
  "title": "string, required",
  "summary": "string",
  "priority": "low | medium | high | null",
  "due_date": "YYYY-MM-DD | null",
  "sections": [
    {
      "heading": "string, required",
      "description": "markdown string",
      "checklist": ["string"]
    }
  ]
}`;

export const AI_PROMPT_INSTRUCTIONS = `Convert the raw task text I provide into JSON for a task tracker.

Rules:
- Return only valid JSON. No markdown fences, no explanation, no extra text.
- Keep every detail (APIs, payloads, code, steps, edge cases). Do not summarize away or omit technical detail.
- Do not invent anything. If information is missing, use null, an empty string, or an empty array as appropriate.
- The output must be either one task object or an array of task objects.
- Use this exact structure:

${TASK_IMPORT_TEMPLATE}

Raw task text:
`;

export type ValidationResult =
  | { ok: true; tasks: TaskImport[] }
  | { ok: false; errors: string[] };

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isValidDateString(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

export function validateTaskImport(input: string): ValidationResult {
  const errors: string[] = [];
  let parsed: unknown;

  if (!input.trim()) {
    return { ok: false, errors: ["Paste JSON to import."] };
  }

  try {
    parsed = JSON.parse(input);
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Unknown parse error";
    return { ok: false, errors: [`Invalid JSON: ${msg}`] };
  }

  const items: unknown[] = Array.isArray(parsed) ? parsed : [parsed];
  if (items.length === 0) {
    return { ok: false, errors: ["JSON array is empty. Provide one task or an array of tasks."] };
  }

  const tasks: TaskImport[] = [];

  items.forEach((item, index) => {
    const label = items.length === 1 ? "Task" : `Task ${index + 1}`;
    if (!isObject(item)) {
      errors.push(`${label}: must be a JSON object.`);
      return;
    }

    // title
    if (typeof item.title !== "string" || !item.title.trim()) {
      errors.push(`${label}: "title" is required and must be a non-empty string.`);
    }

    // summary
    if (item.summary !== undefined && item.summary !== null && typeof item.summary !== "string") {
      errors.push(`${label}: "summary" must be a string when provided.`);
    }

    // priority
    const allowedPriorities: (TaskPriority | null)[] = ["low", "medium", "high", null];
    if (item.priority !== undefined && !allowedPriorities.includes(item.priority as TaskPriority | null)) {
      errors.push(`${label}: "priority" must be one of "low", "medium", "high", or null.`);
    }

    // due_date
    if (item.due_date !== undefined && item.due_date !== null) {
      if (typeof item.due_date !== "string" || !isValidDateString(item.due_date)) {
        errors.push(`${label}: "due_date" must be a valid "YYYY-MM-DD" date or null.`);
      }
    }

    // sections
    let sections: TaskImport["sections"] = [];
    if (item.sections !== undefined) {
      if (!Array.isArray(item.sections)) {
        errors.push(`${label}: "sections" must be an array when provided.`);
      } else {
        sections = [];
        item.sections.forEach((section, sIndex) => {
          const sLabel = `${label}, section ${sIndex + 1}`;
          if (!isObject(section)) {
            errors.push(`${sLabel}: must be an object.`);
            return;
          }
          if (typeof section.heading !== "string" || !section.heading.trim()) {
            errors.push(`${sLabel}: "heading" is required and must be a non-empty string.`);
          }
          if (
            section.description !== undefined &&
            section.description !== null &&
            typeof section.description !== "string"
          ) {
            errors.push(`${sLabel}: "description" must be a string when provided.`);
          }
          if (section.checklist !== undefined) {
            if (!Array.isArray(section.checklist)) {
              errors.push(`${sLabel}: "checklist" must be an array of strings when provided.`);
            } else {
              section.checklist.forEach((c, cIndex) => {
                if (typeof c !== "string") {
                  errors.push(`${sLabel}, checklist item ${cIndex + 1}: must be a string.`);
                }
              });
            }
          }
          sections!.push({
            heading: typeof section.heading === "string" ? section.heading : "",
            description: typeof section.description === "string" ? section.description : "",
            checklist: Array.isArray(section.checklist)
              ? section.checklist.filter((c): c is string => typeof c === "string")
              : [],
          });
        });
      }
    }

    // Only build the task if there were no structural errors for it? We collect all errors.
    if (typeof item.title === "string") {
      tasks.push({
        title: item.title.trim(),
        summary: typeof item.summary === "string" ? item.summary : "",
        priority: (item.priority as TaskPriority | null | undefined) ?? null,
        due_date: typeof item.due_date === "string" ? item.due_date : null,
        sections,
      });
    }
  });

  if (errors.length > 0) return { ok: false, errors };
  return { ok: true, tasks };
}

export function toDbSections(sections: TaskImport["sections"]): TaskSection[] {
  return (sections ?? []).map((s) => ({
    heading: s.heading,
    description: s.description ?? "",
    checklist: (s.checklist ?? []).map((text) => ({ text, done: false })),
  }));
}
