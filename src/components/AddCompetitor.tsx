"use client";

import { useActionState, useEffect, useRef } from "react";
import type { FormState } from "@/lib/actions";

interface Props {
  action: (prev: FormState, form: FormData) => Promise<FormState>;
  autoFocus?: boolean;
}

export default function AddCompetitor({ action, autoFocus }: Props) {
  const [state, formAction, pending] = useActionState(action, {} as FormState);
  const ref = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state?.ok) ref.current?.reset();
  }, [state]);

  return (
    <div>
      <form ref={ref} action={formAction} className="flex gap-2">
        <input
          name="domain"
          required
          autoFocus={autoFocus}
          placeholder="competitor.com"
          className="input sm:w-56"
          aria-label="Competitor domain"
        />
        <button disabled={pending} className="btn btn-primary">
          {pending ? "Reading their site…" : "Track"}
        </button>
      </form>
      {state?.error && (
        <p className="text-xs text-[var(--color-bad)] mt-2 text-left">{state.error}</p>
      )}
      {pending && (
        <p className="text-xs text-[var(--color-muted)] mt-2 text-left">
          Discovering pages and writing the first card — this takes up to a minute.
        </p>
      )}
    </div>
  );
}
