"use client";

import Link from "next/link";
import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ThemeToggle } from "@/components/theme-toggle";
import { createClient } from "@/lib/supabase/client";

const TEST_USER = {
  KycVerified: "approved",
  _id: "69df654837b1798cf49673a5",
  address: "1-76/mainRoad",
  canRetry: true,
  city: "Hyderabad",
  coinsFeatureEnabled: true,
  country: "India",
  dateOfBirth: "12-04-2001",
  email: "sri@mailinator.com",
  hasInvested: true,
  hasUsedOnePercentOffer: true,
  id: "69df654837b1798cf49673a5",
  isActive: true,
  isDocumentsUploaded: true,
  isPIN: true,
  kycComments: "",
  kycverified: "approved",
  loginTime: "2026-12-29T07:14:27.543Z",
  logoutTime: "2026-12-29T09:44:14.261Z",
  maxVerificationAttempts: 2,
  message: "success",
  name: "Sri",
  pan: "XCVBN3215P",
  panNumber: "XCVBN3215P",
  phone: "9991119999",
  pinFeatureEnabled: true,
  pin_enabled: true,
  pincode: "500072",
  referralEnabled: true,
  role: "user",
  showWishList: true,
  state: "Telangana",
  totalCoins: 1313,
  userEmail: "sri@mailinator.com",
  userId: "69df654837b1798cf49673a5",
  userInvested: true,
  userPhone: "9991119999",
  verificationAttemptCount: 0,
  videoMaxPlayCount: 0,
  videoPlayCount: 2,
} as const;

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(searchParams.get("error"));
  const [message] = useState<string | null>(searchParams.get("message"));
  const [pending, setPending] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setPending(true);

    const supabase = createClient();
    const { error: signInError } = await supabase.auth.signInWithPassword({ email: email.trim(), password });

    if (signInError) {
      setPending(false);
      setError(signInError.message);
      return;
    }

    // Static test data (local only) as requested.
    try {
      localStorage.setItem("user", JSON.stringify(TEST_USER));
    } catch {
      // ignore localStorage errors
    }

    const next = searchParams.get("next") || "/projects";
    router.push(next.startsWith("/") ? next : "/projects");
    router.refresh();
  }

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <header className="flex items-center justify-between px-6 py-4">
        <div className="flex items-center gap-2">
          <div className="h-8 w-8 rounded-lg bg-accent flex items-center justify-center text-white font-bold text-sm">W</div>
          <span className="font-semibold text-foreground">Work Tracker</span>
        </div>
        <ThemeToggle />
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-md">
          <div className="bg-surface border border-border rounded-2xl shadow-soft p-8">
            <div className="mb-6">
              <h1 className="text-2xl font-semibold text-foreground">Sign in</h1>
              <p className="mt-1 text-sm text-muted">Welcome back. Sign in to your workspace.</p>
            </div>

            {error && (
              <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">
                {error}
              </div>
            )}
            {message && (
              <div className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-300">
                {message}
              </div>
            )}

            <form onSubmit={onSubmit} className="space-y-4">
              <div>
                <label htmlFor="email" className="block text-sm font-medium text-foreground mb-1.5">
                  Email
                </label>
                <input
                  id="email"
                  name="email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm text-foreground placeholder:text-muted outline-none focus:ring-2 focus:ring-accent/30 focus:border-accent"
                  placeholder="you@example.com"
                />
              </div>
              <div>
                <label htmlFor="password" className="block text-sm font-medium text-foreground mb-1.5">
                  Password
                </label>
                <input
                  id="password"
                  name="password"
                  type="password"
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm text-foreground placeholder:text-muted outline-none focus:ring-2 focus:ring-accent/30 focus:border-accent"
                  placeholder="Your password"
                />
              </div>
              <button
                type="submit"
                disabled={pending}
                className="w-full rounded-lg bg-accent px-4 py-2.5 text-sm font-medium text-white hover:opacity-90 transition-opacity disabled:opacity-60"
              >
                {pending ? "Signing in..." : "Sign in"}
              </button>
            </form>

            <p className="mt-6 text-center text-sm text-muted">
              Don&apos;t have an account?{" "}
              <Link href="/signup" className="text-accent hover:underline font-medium">
                Create one
              </Link>
            </p>
          </div>
          <p className="mt-4 text-center text-xs text-muted">
            New accounts start as <span className="font-medium text-foreground">Reader</span>. An admin can change your role.
          </p>
        </div>
      </main>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-background" />}>
      <LoginForm />
    </Suspense>
  );
}
