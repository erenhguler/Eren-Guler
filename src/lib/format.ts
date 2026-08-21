export function relativeTime(ts: number): string {
  const diff = Date.now() - ts;
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(ts).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

/** Colour-codes a significance score so the eye ranks the feed, not the reader. */
export function sigTone(score: number): string {
  if (score >= 75) return "border-[var(--color-bad)]/40 text-[var(--color-bad)]";
  if (score >= 55) return "border-[var(--color-accent-2)]/40 text-[var(--color-accent-2)]";
  return "border-[var(--color-line-2)] text-[var(--color-muted)]";
}
