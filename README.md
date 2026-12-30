# Work Tracker

Work Tracker is a project-based task tracker built with Next.js (App Router), Tailwind CSS, and Supabase. It supports role-based access control (Reader / Developer / Admin), project and task management, JSON task import with validation/preview, task comments, and a light/dark theme toggle.

## Stack

- **Next.js** (App Router, TypeScript)
- **Tailwind CSS**
- **Supabase** (Auth + Postgres + Row Level Security)
- **Vercel** (deployment)

## Features

- **Auth**: email/password sign up and sign in (Supabase Auth)
- **Roles** (enforced by Supabase RLS, not just UI):
  - **Reader** (default): view all projects/tasks and comment
  - **Developer**: Reader + create/edit/delete projects and tasks, import JSON, assign tasks
  - **Admin**: Developer + manage user roles
- **Projects**: all authenticated users can see all projects
- **Tasks**: title, summary, sections (heading, markdown description, checklist), status, priority, due date, assignee, created date, created by
- **Checklist progress**: section/task checklist completion shown as a percentage/progress bar
- **Comments**: per-task comments
- **JSON import**: paste JSON, validate, preview, then save (single task or array)
- **Copy AI Prompt**: copies instructions + the JSON template for turning raw task text into import-ready JSON
- **UI**: responsive, clean layout with light theme by default and a dark mode toggle that remembers the choice

## Project structure

```text
src/
  app/
    (app)/                # Authenticated app routes (requires login)
      admin/              # Admin user/role management
      projects/           # Projects list, project view, task import/create
      tasks/[id]/         # Task detail + edit
    auth/callback/        # Supabase auth callback (email confirmation / OAuth code exchange)
    login/                # Login page
    signup/               # Signup page
  components/             # UI components (nav, theme toggle, task form, etc.)
  lib/
    supabase/             # Supabase browser/server/middleware clients
    auth.ts               # Current user/profile helpers
    task-import.ts        # JSON import validation + AI prompt/template
    types.ts              # Shared types
supabase/
  migrations/
    001_init.sql          # Tables, triggers, and RLS policies
```

## 1) Prerequisites

- Node.js 18+ (Node 20 recommended)
- npm
- A Supabase project
- (For deployment) a Vercel account

## 2) Supabase setup

1. Create a new project at [supabase.com](https://supabase.com).
2. In the Supabase dashboard, open **SQL Editor** and run the migration:
   - Paste the contents of `supabase/migrations/001_init.sql`
   - Run it
3. Get your API keys from **Project Settings → API**:
   - Project URL
   - `anon` public key
4. (Recommended) In **Authentication → Providers → Email**, decide whether you want email confirmations:
   - If **Confirm email** is enabled, new users must confirm before signing in.
   - The app includes `/auth/callback` to handle the confirmation/code exchange.

### What the migration sets up

- `profiles` table (linked to `auth.users`) with `role` (`reader` / `developer` / `admin`)
- `projects`, `tasks`, `comments` tables
- Trigger to auto-create a `profiles` row on signup (default role: `reader`)
- Trigger to prevent users from changing their own role
- RLS policies that enforce:
  - everyone authenticated can read projects/tasks/comments/profiles
  - only developers/admins can create/edit/delete projects and tasks
  - authenticated users can create comments (as themselves)
  - only admins can change other users' roles
  - users cannot change their own role

## 3) Local environment setup

1. Install dependencies:

   ```bash
   npm install
   ```

2. Create your local env file:

   ```bash
   cp .env.example .env.local
   ```

   On Windows PowerShell:

   ```powershell
   Copy-Item .env.example .env.local
   ```

3. Fill in `.env.local`:

   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
   ```

4. Start the dev server:

   ```bash
   npm run dev
   ```

5. Open [http://localhost:3000](http://localhost:3000).

## 4) Make the first Admin

New users are always created as **Reader**. To promote the first admin:

1. Sign up in the app (or create a user in Supabase Auth).
2. In Supabase **SQL Editor**, run:

   ```sql
   update public.profiles
   set role = 'admin'
   where email = 'your-email@example.com';
   ```

3. Sign out and sign back in (or refresh the page). The Admin area will appear in the nav.

> Note: After that, admins can promote/demote other users from the **Admin** page. RLS + a database trigger prevent users from changing their own role.

## 5) JSON task import

On a project page, click **Add task (JSON)**.

- Choose the target project
- Paste JSON (single task object or an array of task objects)
- Click **Validate & preview** to see clear validation errors or a preview
- Click **Save task(s)** to import

### JSON template

```json
{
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
}
```

### Copy AI Prompt

The import page includes a **Copy AI Prompt** button. It copies instructions plus the template so you can paste it into Claude (or another LLM) together with your raw task text. The prompt instructs the AI to:

- return **only valid JSON**
- **keep every detail** (APIs, payloads, code)
- **not invent anything**

## 6) Deploy to Vercel

1. Push this project to a Git repository (GitHub/GitLab/Bitbucket).
2. In Vercel, click **Add New → Project** and import the repo.
3. Set the environment variables in Vercel (Project Settings → Environment Variables):
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
4. Deploy.
5. In Supabase **Authentication → URL Configuration**, add your Vercel URL:
   - **Site URL**: `https://your-app.vercel.app`
   - **Redirect URLs**: include `https://your-app.vercel.app/auth/callback` (and localhost for dev, e.g. `http://localhost:3000/auth/callback`)

## Notes / security

- Roles are enforced in the database using Supabase RLS policies and triggers.
- The UI hides actions users cannot perform, but the database is the source of truth.
- Users cannot change their own role (blocked by a trigger and by policy/UX).
- Task `sections` are stored as JSONB for flexible structured content and checklist progress.

## Scripts

```bash
npm run dev     # Start local dev server
npm run build   # Production build
npm run start   # Start production server
npm run lint    # Lint
```
