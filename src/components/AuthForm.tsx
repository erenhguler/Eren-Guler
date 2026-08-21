"use client";

import { useActionState } from "react";
import Link from "next/link";
import type { FormState } from "@/lib/actions";

interface Props {
  mode: "login" | "signup";
  action: (prev: FormState, form: FormData) => Promise<FormState>;
}

export default function AuthForm({ mode, action }: Props) {
  const [state, formAction, pending] = useActionState(action, {} as FormState);
  const isSignup = mode === "signup";

  return (
    <div className="w-full max-w-sm">
      <h1 className="h-display text-3xl mb-2">
        {isSignup ? "Start your trial" : "Welcome back"}
      </h1>
      <p className="text-sm text-[var(--color-muted)] mb-7">
        {isSignup
          ? "14 days free. No card required."
          : "Sign in to your battlecards."}
      </p>

      <form action={formAction} className="space-y-3.5">
        {isSignup && (
          <>
            <Field label="Your name" name="name" placeholder="Jordan Reyes" autoComplete="name" />
            <Field label="Company" name="company" placeholder="Northwind" autoComplete="organization" />
          </>
        )}
        <Field
          label="Work email"
          name="email"
          type="email"
          required
          placeholder="you@company.com"
          autoComplete="email"
        />
        <Field
          label="Password"
          name="password"
          type="password"
          required
          placeholder={isSignup ? "At least 8 characters" : "••••••••"}
          autoComplete={isSignup ? "new-password" : "current-password"}
        />

        {state?.error && (
          <p className="text-sm text-[var(--color-bad)] bg-[var(--color-bad)]/10 border border-[var(--color-bad)]/25 rounded-lg px-3 py-2">
            {state.error}
          </p>
        )}

        <button type="submit" disabled={pending} className="btn btn-primary w-full py-2.5">
          {pending ? "Working…" : isSignup ? "Create account" : "Sign in"}
        </button>
      </form>

      <p className="text-sm text-[var(--color-muted)] mt-6">
        {isSignup ? (
          <>
            Already have an account?{" "}
            <Link href="/login" className="text-[var(--color-accent)] hover:underline">
              Sign in
            </Link>
          </>
        ) : (
          <>
            New here?{" "}
            <Link href="/signup" className="text-[var(--color-accent)] hover:underline">
              Start free
            </Link>
          </>
        )}
      </p>
    </div>
  );
}

function Field({
  label,
  ...props
}: { label: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="block">
      <span className="block text-xs font-medium text-[var(--color-muted)] mb-1.5">{label}</span>
      <input className="input" {...props} />
    </label>
  );
}
