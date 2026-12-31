export type Role = "admin" | "developer" | "reader";
export type TaskStatus = "todo" | "in_progress" | "done";
export type TaskPriority = "low" | "medium" | "high";
export type TaskTrack = "developer" | "devops";

export interface Profile {
  id: string;
  email: string;
  display_name: string | null;
  role: Role;
  created_at: string;
}

export interface Project {
  id: string;
  name: string;
  description: string;
  created_by: string | null;
  created_at: string;
}

export interface ChecklistItem {
  text: string;
  done: boolean;
}

export interface TaskSection {
  heading: string;
  description: string;
  checklist: ChecklistItem[];
}

export interface Task {
  id: string;
  project_id: string;
  title: string;
  summary: string;
  status: TaskStatus;
  priority: TaskPriority | null;
  due_date: string | null;
  assignee_id: string | null;
  sections: TaskSection[];
  track: TaskTrack;
  created_by: string | null;
  created_at: string;
  assignee?: Pick<Profile, "id" | "display_name" | "email"> | null;
  creator?: Pick<Profile, "id" | "display_name" | "email"> | null;
}

export interface Comment {
  id: string;
  task_id: string;
  user_id: string;
  body: string;
  created_at: string;
  author?: Pick<Profile, "id" | "display_name" | "email"> | null;
}

export interface TaskImport {
  title: string;
  summary?: string;
  priority?: TaskPriority | null;
  due_date?: string | null;
  sections?: {
    heading: string;
    description?: string;
    checklist?: string[];
  }[];
}
