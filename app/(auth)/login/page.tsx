import type { Metadata } from "next";
import { Suspense } from "react";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign In — Kash Created Performance Hub" };

export default function LoginPage() {
  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-grid px-4">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage:
            "radial-gradient(60% 50% at 15% 10%, hsl(var(--surface-blue) / 0.9) 0%, transparent 60%), radial-gradient(55% 45% at 90% 85%, hsl(var(--surface-peach) / 0.7) 0%, transparent 60%)",
        }}
      />

      <div className="relative w-full max-w-sm space-y-8">
        <div className="space-y-2 text-center">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-primary text-primary-foreground font-semibold shadow-soft">
            KC
          </div>
          <h1 className="text-xl font-semibold tracking-tight text-foreground">
            Kash Created Performance Hub
          </h1>
          <p className="text-sm text-muted-foreground">Sign in to view your reporting.</p>
        </div>

        <div className="rounded-2xl border border-border bg-card p-6 shadow-soft-lg">
          <Suspense fallback={null}>
            <LoginForm />
          </Suspense>
        </div>
      </div>
    </main>
  );
}
