"use client";

import { useState, useTransition } from "react";
import {
  deleteCompetitorAction,
  refreshCompetitorAction,
  rotateShareLinkAction,
  toggleShareAction,
} from "@/lib/actions";

interface Props {
  competitorId: string;
  shareUrl: string;
  shareEnabled: boolean;
}

export default function CompetitorActions({ competitorId, shareUrl, shareEnabled }: Props) {
  const [pending, start] = useTransition();
  const [copied, setCopied] = useState(false);
  const [confirming, setConfirming] = useState(false);

  const fullUrl = typeof window !== "undefined" ? `${window.location.origin}${shareUrl}` : shareUrl;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(fullUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard can be blocked; the link is visible below regardless.
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        onClick={() => start(() => refreshCompetitorAction(competitorId))}
        disabled={pending}
        className="btn btn-ghost"
      >
        {pending ? "Checking…" : "Check now"}
      </button>

      {shareEnabled ? (
        <>
          <button onClick={copy} className="btn btn-ghost">
            {copied ? "Copied ✓" : "Copy rep link"}
          </button>
          <button
            onClick={() => start(() => rotateShareLinkAction(competitorId))}
            disabled={pending}
            className="btn btn-ghost"
            title="Invalidate the old link and create a new one"
          >
            Rotate
          </button>
          <button
            onClick={() => start(() => toggleShareAction(competitorId, false))}
            disabled={pending}
            className="btn btn-ghost"
          >
            Disable link
          </button>
        </>
      ) : (
        <button
          onClick={() => start(() => toggleShareAction(competitorId, true))}
          disabled={pending}
          className="btn btn-ghost"
        >
          Enable rep link
        </button>
      )}

      {confirming ? (
        <span className="flex items-center gap-2">
          <button
            onClick={() => start(() => deleteCompetitorAction(competitorId))}
            disabled={pending}
            className="btn btn-ghost text-[var(--color-bad)] border-[var(--color-bad)]/40"
          >
            Confirm delete
          </button>
          <button onClick={() => setConfirming(false)} className="btn btn-ghost">
            Cancel
          </button>
        </span>
      ) : (
        <button onClick={() => setConfirming(true)} className="btn btn-ghost">
          Delete
        </button>
      )}
    </div>
  );
}
