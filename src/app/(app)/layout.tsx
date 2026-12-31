import { requireUser } from "@/lib/auth";
import { AppShell } from "@/components/app-shell";
import { ToastProvider } from "@/components/toast";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { supabase, profile } = await requireUser();

  const { data: projects } = await supabase
    .from("projects")
    .select("id, name")
    .order("name");

  return (
    <ToastProvider>
      <AppShell profile={profile} projects={(projects ?? []) as { id: string; name: string }[]}>
        {children}
      </AppShell>
    </ToastProvider>
  );
}
