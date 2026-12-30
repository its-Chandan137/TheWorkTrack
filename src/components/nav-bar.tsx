"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Menu, X, LogOut, FolderKanban, Shield } from "lucide-react";
import { ThemeToggle } from "@/components/theme-toggle";
import type { Profile } from "@/lib/types";
import { cn } from "@/lib/utils";
import { signOut } from "@/app/(app)/actions";

function roleBadge(role: string) {
  const styles: Record<string, string> = {
    admin: "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300",
    developer: "bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300",
    reader: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300",
  };
  return styles[role] ?? styles.reader;
}

export function NavBar({ profile }: { profile: Profile }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  const links = [
    { href: "/projects", label: "Projects", icon: FolderKanban, show: true },
    { href: "/admin", label: "Admin", icon: Shield, show: profile.role === "admin" },
  ].filter((l) => l.show);

  const name = profile.display_name || profile.email;

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-surface/90 backdrop-blur">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="flex h-14 items-center justify-between gap-4">
          <div className="flex items-center gap-6">
            <Link href="/projects" className="flex items-center gap-2">
              <div className="h-8 w-8 rounded-lg bg-accent flex items-center justify-center text-white font-bold text-sm">
                W
              </div>
              <span className="font-semibold text-foreground hidden sm:inline">Work Tracker</span>
            </Link>
            <nav className="hidden md:flex items-center gap-1">
              {links.map((link) => {
                const active = pathname === link.href || pathname.startsWith(link.href + "/");
                const Icon = link.icon;
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    className={cn(
                      "inline-flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium transition-colors",
                      active
                        ? "bg-surface-muted text-foreground"
                        : "text-muted hover:text-foreground hover:bg-surface-muted"
                    )}
                  >
                    <Icon size={16} />
                    {link.label}
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <div className="hidden sm:flex items-center gap-2 mr-1">
              <span className="text-sm text-muted max-w-[180px] truncate">{name}</span>
              <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-medium capitalize", roleBadge(profile.role))}>
                {profile.role}
              </span>
            </div>
            <ThemeToggle />
            <form action={signOut} className="hidden md:block">
              <button
                type="submit"
                className="inline-flex h-9 items-center gap-2 rounded-md border border-border bg-surface px-3 text-sm text-muted hover:text-foreground hover:bg-surface-muted transition-colors"
                title="Sign out"
              >
                <LogOut size={15} />
                <span className="hidden lg:inline">Sign out</span>
              </button>
            </form>
            <button
              type="button"
              className="md:hidden inline-flex h-9 w-9 items-center justify-center rounded-md border border-border bg-surface text-muted"
              onClick={() => setOpen((v) => !v)}
              aria-label="Toggle menu"
            >
              {open ? <X size={18} /> : <Menu size={18} />}
            </button>
          </div>
        </div>

        {open && (
          <div className="md:hidden border-t border-border py-3 space-y-2">
            <div className="px-1 pb-2 flex items-center gap-2">
              <span className="text-sm text-foreground truncate">{name}</span>
              <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-medium capitalize", roleBadge(profile.role))}>
                {profile.role}
              </span>
            </div>
            {links.map((link) => {
              const active = pathname === link.href || pathname.startsWith(link.href + "/");
              const Icon = link.icon;
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setOpen(false)}
                  className={cn(
                    "flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium",
                    active ? "bg-surface-muted text-foreground" : "text-muted hover:text-foreground hover:bg-surface-muted"
                  )}
                >
                  <Icon size={16} />
                  {link.label}
                </Link>
              );
            })}
            <form action={signOut}>
              <button
                type="submit"
                className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm font-medium text-muted hover:text-foreground hover:bg-surface-muted"
              >
                <LogOut size={16} />
                Sign out
              </button>
            </form>
          </div>
        )}
      </div>
    </header>
  );
}
