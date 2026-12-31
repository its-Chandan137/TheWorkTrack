"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, AlertCircle, Copy, FileJson, Eye, Save, Loader2 } from "lucide-react";
import { AI_PROMPT_INSTRUCTIONS, TASK_IMPORT_TEMPLATE, validateTaskImport } from "@/lib/task-import";
import { importTasks } from "./actions";
import type { TaskImport } from "@/lib/types";
import { cn } from "@/lib/utils";

type ProjectOption = { id: string; name: string };

export function TaskImportClient({
  projects,
  initialProjectId,
  initialTrack = "developer",
}: {
  projects: ProjectOption[];
  initialProjectId: string;
  initialTrack?: "developer" | "devops";
}) {
  const router = useRouter();
  const [projectId, setProjectId] = useState(initialProjectId);
  const [track, setTrack] = useState<"developer" | "devops">(initialTrack);
  const [jsonText, setJsonText] = useState("");
  const [errors, setErrors] = useState<string[]>([]);
  const [preview, setPreview] = useState<TaskImport[] | null>(null);
  const [copied, setCopied] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const promptText = useMemo(() => AI_PROMPT_INSTRUCTIONS, []);

  function handleValidate() {
    setSaveError(null);
    setSaveSuccess(null);
    const result = validateTaskImport(jsonText);
    if (!result.ok) {
      setErrors(result.errors);
      setPreview(null);
      return;
    }
    setErrors([]);
    setPreview(result.tasks);
  }

  async function handleCopyPrompt() {
    try {
      await navigator.clipboard.writeText(promptText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback
      const ta = document.createElement("textarea");
      ta.value = promptText;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }

  function handleSave() {
    setSaveError(null);
    setSaveSuccess(null);
    const result = validateTaskImport(jsonText);
    if (!result.ok) {
      setErrors(result.errors);
      setPreview(null);
      return;
    }
    setErrors([]);
    setPreview(result.tasks);

    startTransition(async () => {
      const response = await importTasks({ projectId, track, tasks: result.tasks });
      if (!response.ok) {
        setSaveError(response.error);
        return;
      }
      setSaveSuccess(
        `${response.count} ${response.count === 1 ? "task" : "tasks"} imported to ${track === "devops" ? "DevOps" : "Developer"}.`
      );
      setJsonText("");
      setPreview(null);
      setTimeout(() => {
        router.push(`/projects/${projectId}?track=${track}`);
        router.refresh();
      }, 700);
    });
  }

  function loadTemplate() {
    setJsonText(TASK_IMPORT_TEMPLATE);
    setErrors([]);
    setPreview(null);
    setSaveError(null);
    setSaveSuccess(null);
  }

  return (
    <div className="grid gap-6 lg:grid-cols-5">
      <div className="lg:col-span-3 space-y-5">
        <div className="rounded-2xl border border-border bg-surface p-5 shadow-soft space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="project" className="block text-sm font-medium text-foreground mb-1.5">
                Project <span className="text-red-500">*</span>
              </label>
              <select
                id="project"
                value={projectId}
                onChange={(e) => setProjectId(e.target.value)}
                className="w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm text-foreground outline-none focus:ring-2 focus:ring-accent/30 focus:border-accent"
              >
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="track" className="block text-sm font-medium text-foreground mb-1.5">
                Tab / track <span className="text-red-500">*</span>
              </label>
              <select
                id="track"
                value={track}
                onChange={(e) => setTrack(e.target.value === "devops" ? "devops" : "developer")}
                className="w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm text-foreground outline-none focus:ring-2 focus:ring-accent/30 focus:border-accent"
              >
                <option value="developer">Developer</option>
                <option value="devops">DevOps</option>
              </select>
            </div>
            <p className="sm:col-span-2 -mt-2 text-xs text-muted">Imported task(s) go to the selected project and tab. You can change this before saving.</p>
          </div>

          <div>
            <div className="flex items-center justify-between gap-3 mb-1.5">
              <label htmlFor="json" className="block text-sm font-medium text-foreground">
                Task JSON <span className="text-red-500">*</span>
              </label>
              <button
                type="button"
                onClick={loadTemplate}
                className="text-xs text-accent hover:underline"
              >
                Insert template
              </button>
            </div>
            <textarea
              id="json"
              value={jsonText}
              onChange={(e) => {
                setJsonText(e.target.value);
                setPreview(null);
                setErrors([]);
                setSaveError(null);
                setSaveSuccess(null);
              }}
              rows={18}
              spellCheck={false}
              className="w-full rounded-lg border border-border bg-background px-3 py-3 text-sm text-foreground font-mono outline-none focus:ring-2 focus:ring-accent/30 focus:border-accent resize-y"
              placeholder={'Paste a task object or an array of tasks...\n\n{\n  "title": "My task",\n  "summary": "...",\n  "priority": "high",\n  "due_date": "2026-01-15",\n  "sections": []\n}'}
            />
            <p className="mt-1.5 text-xs text-muted">
              Accepts a single task object or an array of task objects.
            </p>
          </div>

          {errors.length > 0 && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 dark:border-red-900/50 dark:bg-red-950/30">
              <div className="flex items-center gap-2 text-sm font-medium text-red-700 dark:text-red-300">
                <AlertCircle size={16} />
                Validation errors
              </div>
              <ul className="mt-2 space-y-1 text-sm text-red-700 dark:text-red-300 list-disc pl-5">
                {errors.map((err, i) => (
                  <li key={i}>{err}</li>
                ))}
              </ul>
            </div>
          )}

          {saveError && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">
              {saveError}
            </div>
          )}

          {saveSuccess && (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-300 flex items-center gap-2">
              <CheckCircle2 size={16} />
              {saveSuccess}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={handleValidate}
              className="inline-flex items-center gap-2 rounded-lg border border-border bg-surface px-4 py-2.5 text-sm font-medium text-foreground hover:bg-surface-muted"
            >
              <Eye size={15} />
              Validate & preview
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={isPending || !jsonText.trim()}
              className="inline-flex items-center gap-2 rounded-lg bg-accent px-4 py-2.5 text-sm font-medium text-white hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isPending ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}
              {isPending ? "Saving..." : "Save task(s)"}
            </button>
          </div>
        </div>

        {/* Preview */}
        {preview && (
          <div className="rounded-2xl border border-border bg-surface p-5 shadow-soft">
            <div className="flex items-center gap-2 mb-4">
              <CheckCircle2 size={16} className="text-emerald-600" />
              <h2 className="text-sm font-semibold text-foreground">
                Preview ({preview.length} {preview.length === 1 ? "task" : "tasks"})
              </h2>
            </div>
            <div className="space-y-4">
              {preview.map((task, i) => (
                <div key={i} className={cn("rounded-xl border border-border bg-background p-4", preview.length > 1 && "border-l-4 border-l-accent/40")}>
                  <div className="flex items-start justify-between gap-3 flex-wrap">
                    <div>
                      <p className="font-medium text-foreground">{task.title}</p>
                      {task.summary && <p className="mt-1 text-sm text-muted">{task.summary}</p>}
                    </div>
                    <div className="flex items-center gap-2 text-xs">
                      {task.priority && (
                        <span className="rounded-full bg-surface-muted px-2 py-1 capitalize text-foreground">{task.priority}</span>
                      )}
                      {task.due_date && (
                        <span className="rounded-full bg-surface-muted px-2 py-1 text-foreground">Due {task.due_date}</span>
                      )}
                    </div>
                  </div>
                  {task.sections && task.sections.length > 0 && (
                    <div className="mt-4 space-y-3">
                      {task.sections.map((section, si) => (
                        <div key={si} className="border-t border-border pt-3">
                          <p className="text-sm font-medium text-foreground">{section.heading}</p>
                          {section.description && (
                            <p className="mt-1 text-xs text-muted line-clamp-3 whitespace-pre-wrap">{section.description}</p>
                          )}
                          {section.checklist && section.checklist.length > 0 && (
                            <ul className="mt-2 space-y-1">
                              {section.checklist.map((item, ci) => (
                                <li key={ci} className="flex items-start gap-2 text-xs text-muted">
                                  <span className="mt-0.5 h-3.5 w-3.5 rounded border border-border bg-surface shrink-0" />
                                  <span>{item}</span>
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* AI Prompt panel */}
      <div className="lg:col-span-2 space-y-4">
        <div className="rounded-2xl border border-border bg-surface p-5 shadow-soft">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <FileJson size={16} className="text-accent" />
                <h2 className="text-sm font-semibold text-foreground">Copy AI Prompt</h2>
              </div>
              <p className="mt-1 text-xs text-muted">
                Copy this prompt and paste it into Claude with your raw task text. It tells the AI to return only valid JSON in the right format.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleCopyPrompt}
            className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-lg border border-border bg-background px-4 py-2.5 text-sm font-medium text-foreground hover:bg-surface-muted"
          >
            <Copy size={15} />
            {copied ? "Copied!" : "Copy AI Prompt"}
          </button>

          <div className="mt-4">
            <p className="text-xs font-medium text-muted mb-2">Prompt preview (instructions + template)</p>
            <pre className="max-h-[420px] overflow-auto rounded-lg border border-border bg-background p-3 text-[11px] leading-relaxed text-muted whitespace-pre-wrap">
              {promptText}
            </pre>
          </div>
        </div>

        <div className="rounded-2xl border border-border bg-surface p-5 shadow-soft">
          <h3 className="text-sm font-semibold text-foreground">JSON template</h3>
          <p className="mt-1 text-xs text-muted">Use this structure. You can pass a single object or an array.</p>
          <pre className="mt-3 overflow-auto rounded-lg border border-border bg-background p-3 text-[11px] leading-relaxed text-muted whitespace-pre-wrap">
            {TASK_IMPORT_TEMPLATE}
          </pre>
        </div>
      </div>
    </div>
  );
}
