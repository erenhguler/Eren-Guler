"use client";

import { useState } from "react";
import type { PlanId } from "@/lib/plans";

interface Props {
  planId: PlanId;
  current: boolean;
  configured: boolean;
  hasSubscription: boolean;
}

export default function BillingActions({ planId, current, configured, hasSubscription }: Props) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function go(endpoint: string, body?: unknown) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body ?? {}),
      });
      const data = (await res.json()) as { url?: string; error?: string };
      if (data.url) {
        window.location.href = data.url;
        return;
      }
      setError(data.error ?? "Something went wrong.");
    } catch {
      setError("Could not reach the billing service.");
    } finally {
      setBusy(false);
    }
  }

  if (current) {
    return (
      <>
        <button
          onClick={() => go("/api/stripe/portal")}
          disabled={busy}
          className="btn btn-ghost w-full"
        >
          {busy ? "Opening…" : "Manage subscription"}
        </button>
        {error && <Err msg={error} />}
      </>
    );
  }

  return (
    <>
      <button
        onClick={() =>
          hasSubscription ? go("/api/stripe/portal") : go("/api/stripe/checkout", { planId })
        }
        disabled={busy || !configured}
        className={`btn w-full ${planId === "team" ? "btn-primary" : "btn-ghost"}`}
      >
        {busy ? "Opening…" : hasSubscription ? "Switch plan" : "Choose plan"}
      </button>
      {error && <Err msg={error} />}
    </>
  );
}

const Err = ({ msg }: { msg: string }) => (
  <p className="text-xs text-[var(--color-bad)] mt-2">{msg}</p>
);
