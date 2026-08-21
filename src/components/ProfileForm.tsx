"use client";

import { useActionState } from "react";
import type { FormState } from "@/lib/actions";
import type { Org } from "@/lib/db/schema";

interface Props {
  action: (prev: FormState, form: FormData) => Promise<FormState>;
  org: Org;
  submitLabel: string;
}

export default function ProfileForm({ action, org, submitLabel }: Props) {
  const [state, formAction, pending] = useActionState(action, {} as FormState);

  return (
    <form action={formAction} className="space-y-4">
      <div className="grid sm:grid-cols-2 gap-4">
        <label className="block">
          <Label>Your product</Label>
          <input
            name="productName"
            required
            defaultValue={org.productName ?? ""}
            placeholder="Northwind Analytics"
            className="input"
          />
        </label>
        <label className="block">
          <Label>Your domain</Label>
          <input
            name="productDomain"
            defaultValue={org.productDomain ?? ""}
            placeholder="northwind.com"
            className="input"
          />
        </label>
      </div>

      <label className="block">
        <Label>How do you win?</Label>
        <textarea
          name="positioning"
          rows={4}
          defaultValue={org.positioning ?? ""}
          placeholder="We're the analytics tool that non-technical teams can actually self-serve. We win on time-to-first-dashboard and on governance — field-level permissions and SSO are on every plan, not gated to Enterprise."
          className="input resize-y"
        />
        <Hint>
          Write it the way you&rsquo;d say it on a call. This is the frame every card is built
          against.
        </Hint>
      </label>

      <label className="block">
        <Label>Who do you sell to?</Label>
        <input
          name="icp"
          defaultValue={org.icp ?? ""}
          placeholder="RevOps and data leads at 50–500 person B2B SaaS companies"
          className="input"
        />
      </label>

      {state?.error && (
        <p className="text-sm text-[var(--color-bad)] bg-[var(--color-bad)]/10 border border-[var(--color-bad)]/25 rounded-lg px-3 py-2">
          {state.error}
        </p>
      )}

      <button disabled={pending} className="btn btn-primary px-5 py-2.5">
        {pending ? "Saving…" : submitLabel}
      </button>
    </form>
  );
}

const Label = ({ children }: { children: React.ReactNode }) => (
  <span className="block text-xs font-medium text-[var(--color-muted)] mb-1.5">{children}</span>
);
const Hint = ({ children }: { children: React.ReactNode }) => (
  <span className="block text-xs text-[var(--color-muted)] mt-1.5 leading-relaxed">{children}</span>
);
