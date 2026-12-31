"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  PanelLeftClose, PanelLeftOpen, FolderKanban, Shield, LogOut, Plus,
} from "lucide-react";
import { ThemeToggle } from "@/components/theme-toggle";
import { NavProgress } from "@/components/nav-progress";
import type { Profile } from "@/lib/types";
import { cn } from "@/lib/utils";
import { signOut } from "@/app/(app)/actions";

type ProjectNavItem = { id: string; name: string };

export function AppShell({
  profile,
  projects,
  children,
}: {
  profile: Profile;
  projects: ProjectNavItem[];
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const v = localStorage.getItem("sidebar-collapsed");
    if (v === "1") setCollapsed(true);
  }, []);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  function toggleCollapsed() {
    setCollapsed((v) => {
      const next = !v;
      localStorage.setItem("sidebar-collapsed", next ? "1" : "0");
      return next;
    });
  }

  const name = profile.display_name || profile.email;

  const navLink = (href: string, label: string, Icon: React.ComponentType<{ size?: number | string; className?: string }>, active: boolean) => (
    <Link
      href={href}
      title={collapsed ? label : undefined}
      className={cn(
        "group flex items-center gap-2.5 rounded-md px-2.5 py-2 text-[13px] font-medium transition-colors",
        active ? "bg-surface-muted text-foreground" : "text-muted hover:bg-surface-muted hover:text-foreground"
      )}
    >
      <Icon size={16} className="shrink-0" />
      {!collapsed && <span className="truncate">{label}</span>}
    </Link>
  );

  return (
    <div className="min-h-screen bg-background text-foreground">
      <NavProgress />

      {/* Mobile top bar */}
      <div className="sticky top-0 z-40 flex h-12 items-center gap-2 border-b border-border bg-surface/95 px-3 backdrop-blur md:hidden">
        <button
          type="button"
          onClick={() => setMobileOpen((v) => !v)}
          className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-border text-muted"
          aria-label="Open menu"
        >
          <PanelLeftOpen size={16} />
        </button>
        <Link href="/projects" className="flex items-center gap-2">
          <div className="h-6 w-6 rounded-md bg-accent text-white flex items-center justify-center text-[11px] font-bold">W</div>
          <span className="text-sm font-semibold">Work Tracker</span>
        </Link>
        <div className="ml-auto"><ThemeToggle /></div>
      </div>

      {mobileOpen && (
        <button aria-label="Close menu" className="fixed inset-0 z-40 bg-black/30 md:hidden" onClick={() => setMobileOpen(false)} />
      )}

      <div className="flex min-h-screen md:min-h-[calc(100vh-0px)]">
        <aside
          className={cn(
            "fixed inset-y-0 left-0 z-50 flex flex-col border-r border-border bg-surface transition-all duration-200 md:sticky md:top-0 md:h-screen md:translate-x-0",
            collapsed ? "w-[60px]" : "w-[252px]",
            mobileOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"
          )}
        >
          <div className={cn("flex h-12 items-center border-b border-border px-3", collapsed ? "justify-center" : "justify-between")}>
            {!collapsed && (
              <Link href="/projects" className="flex items-center gap-2 min-w-0">
                <div className="h-7 w-7 rounded-md bg-accent text-white flex items-center justify-center text-xs font-bold shrink-0">W</div>
                <span className="text-sm font-semibold truncate">Work Tracker</span>
              </Link>
            )}
            {collapsed && (
              <div className="h-7 w-7 rounded-md bg-accent text-white flex items-center justify-center text-xs font-bold">W</div>
            )}
            <button
              type="button"
              onClick={toggleCollapsed}
              className={cn("hidden md:inline-flex h-7 w-7 items-center justify-center rounded-md text-muted hover:bg-surface-muted hover:text-foreground", collapsed && "absolute top-2.5 left-1/2 -translate-x-1/2 mt-10")}
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            >
              {collapsed ? <PanelLeftOpen size={15} /> : <PanelLeftClose size={15} />}
            </button>
          </div>

          <div className={cn("flex-1 overflow-y-auto px-2 py-3 space-y-4", collapsed && "px-1.5")}>
            <div className="space-y-0.5">
              {!collapsed && <p className="px-2.5 pb-1 text-[11px] font-medium uppercase tracking-wider text-muted">Workspace</p>}
              {navLink("/projects", "Projects", FolderKanban, pathname === "/projects" || (pathname.startsWith("/projects/") && !pathname.includes("/projects/")))}
              {profile.role === "admin" && navLink("/admin", "Admin", Shield, pathname.startsWith("/admin"))}
            </div>

            <div className="space-y-0.5">
              {!collapsed && (
                <div className="flex items-center justify-between px-2.5 pb-1">
                  <p className="text-[11px] font-medium uppercase tracking-wider text-muted">Projects</p>
                  {(profile.role === "admin" || profile.role === "developer") && (
                    <Link href="/projects/new" className="text-muted hover:text-foreground" title="New project">
                      <Plus size={13} />
                    </Link>
                  )}
                </div>
              )}
              {projects.map((p) => {
                const active = pathname === `/projects/${p.id}` || pathname.startsWith(`/projects/${p.id}/`);
                return (
                  <Link
                    key={p.id}
                    href={`/projects/${p.id}`}
                    title={collapsed ? p.name : undefined}
                    className={cn(
                      "flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-[13px] transition-colors",
                      active ? "bg-surface-muted text-foreground font-medium" : "text-muted hover:bg-surface-muted hover:text-foreground"
                    )}
                  >
                    <span className={cn("h-1.5 w-1.5 rounded-full shrink-0", active ? "bg-accent" : "bg-border")} />
                    {!collapsed && <span className="truncate">{p.name}</span>}
                  </Link>
                );
              })}
              {projects.length === 0 && !collapsed && (
                <p className="px-2.5 py-2 text-xs text-muted">No projects yet.</p>
              )}
            </div>
          </div>

          <div className={cn("border-t border-border p-2 space-y-1", collapsed && "px-1.5")}>
            <div className={cn("flex items-center gap-2 rounded-md px-2 py-2", collapsed && "justify-center px-0")}>
              <div className="h-7 w-7 rounded-full bg-accent/15 text-accent flex items-center justify-center text-[11px] font-semibold shrink-0">
                {(name || "?").slice(0, 1).toUpperCase()}
              </div>
              {!collapsed && (
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-medium text-foreground">{name}</p>
                  <p className="truncate text-[11px] text-muted capitalize">{profile.role}</p>
                </div>
              )}
            </div>
            <div className={cn("flex items-center gap-1", collapsed ? "flex-col" : "px-1")}>
              <ThemeToggle />
              <form action={signOut}>
                <button
                  type="submit"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-border bg-surface text-muted hover:text-foreground hover:bg-surface-muted"
                  title="Sign out"
                  aria-label="Sign out"
                >
                  <LogOut size={15} />
                </button>
              </form>
            </div>
          </div>
        </aside>

        <main className="min-w-0 flex-1">
          <div className="mx-auto max-w-[1400px] px-4 py-5 sm:px-6 sm:py-6">{children}</div>
        </main>
      </div>
    </div>
  );
}
