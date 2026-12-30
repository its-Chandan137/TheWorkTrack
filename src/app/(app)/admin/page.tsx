import { redirect } from "next/navigation";
import { Shield, User } from "lucide-react";
import { requireUser, isAdmin } from "@/lib/auth";
import { formatDate, cn } from "@/lib/utils";
import { updateUserRole } from "./actions";

function roleBadge(role: string) {
  const styles: Record<string, string> = {
    admin: "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300",
    developer: "bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300",
    reader: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300",
  };
  return styles[role] ?? styles.reader;
}

export default async function AdminPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; message?: string }>;
}) {
  const { supabase, profile } = await requireUser();
  if (!isAdmin(profile.role)) redirect("/projects");
  const sp = await searchParams;

  const { data: profiles, error } = await supabase
    .from("profiles")
    .select("*")
    .order("created_at", { ascending: true });

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm text-muted">Administration</p>
        <h1 className="text-2xl font-semibold text-foreground flex items-center gap-2">
          <Shield size={22} className="text-accent" />
          Users & roles
        </h1>
        <p className="mt-1 text-sm text-muted">
          Manage user roles. Everyone signs up as a Reader. You cannot change your own role.
        </p>
      </div>

      {sp.error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">
          {sp.error}
        </div>
      )}
      {sp.message && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-300">
          {sp.message}
        </div>
      )}
      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">
          Failed to load users: {error.message}
        </div>
      )}

      <div className="rounded-2xl border border-border bg-surface shadow-soft overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead className="bg-surface-muted/70 border-b border-border">
              <tr>
                <th className="px-4 py-3 text-left font-medium text-muted">User</th>
                <th className="px-4 py-3 text-left font-medium text-muted">Email</th>
                <th className="px-4 py-3 text-left font-medium text-muted">Current role</th>
                <th className="px-4 py-3 text-left font-medium text-muted">Joined</th>
                <th className="px-4 py-3 text-left font-medium text-muted">Change role</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {(profiles ?? []).map((p) => {
                const isSelf = p.id === profile.id;
                return (
                  <tr key={p.id} className="align-middle">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <div className="h-8 w-8 rounded-full bg-surface-muted border border-border flex items-center justify-center text-muted">
                          <User size={14} />
                        </div>
                        <div>
                          <p className="font-medium text-foreground">
                            {p.display_name || "—"}
                            {isSelf && <span className="ml-2 text-xs text-muted">(you)</span>}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-muted">{p.email}</td>
                    <td className="px-4 py-3">
                      <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-medium capitalize", roleBadge(p.role))}>
                        {p.role}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-muted">{formatDate(p.created_at)}</td>
                    <td className="px-4 py-3">
                      {isSelf ? (
                        <span className="text-xs text-muted">You can&apos;t change your own role.</span>
                      ) : (
                        <form action={updateUserRole} className="flex items-center gap-2">
                          <input type="hidden" name="user_id" value={p.id} />
                          <select
                            name="role"
                            defaultValue={p.role}
                            className="rounded-md border border-border bg-background px-2.5 py-2 text-sm text-foreground outline-none focus:ring-2 focus:ring-accent/30 focus:border-accent"
                          >
                            <option value="reader">Reader</option>
                            <option value="developer">Developer</option>
                            <option value="admin">Admin</option>
                          </select>
                          <button
                            type="submit"
                            className="rounded-md border border-border bg-surface px-3 py-2 text-sm font-medium text-foreground hover:bg-surface-muted"
                          >
                            Save
                          </button>
                        </form>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {(!profiles || profiles.length === 0) && (
          <div className="px-4 py-10 text-center text-sm text-muted">No users found.</div>
        )}
      </div>

      <div className="rounded-xl border border-border bg-surface p-4 text-sm text-muted">
        <p className="font-medium text-foreground mb-1">Role permissions</p>
        <ul className="list-disc pl-5 space-y-1">
          <li><span className="font-medium text-foreground">Reader</span>: view all projects and tasks, and comment.</li>
          <li><span className="font-medium text-foreground">Developer</span>: everything a Reader can do, plus create/edit/delete projects and tasks, import JSON, and assign tasks.</li>
          <li><span className="font-medium text-foreground">Admin</span>: everything a Developer can do, plus manage user roles.</li>
        </ul>
      </div>
    </div>
  );
}
