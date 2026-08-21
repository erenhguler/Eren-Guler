import type { PageFacts } from "./crawl";

export interface TextDiff {
  added: string[];
  removed: string[];
  /** 0-1 share of the document that moved. */
  churn: number;
}

/**
 * Line-level set diff. Deliberately not a character diff: we care about copy
 * that appeared or disappeared, not how it was re-wrapped.
 */
export function diffText(before: string, after: string): TextDiff {
  const norm = (s: string) =>
    s
      .split("\n")
      .map((l) => l.trim())
      .filter((l) => l.length > 2);

  const b = norm(before);
  const a = norm(after);
  const bSet = new Set(b.map(canonical));
  const aSet = new Set(a.map(canonical));

  const added = a.filter((l) => !bSet.has(canonical(l)));
  const removed = b.filter((l) => !aSet.has(canonical(l)));

  const total = Math.max(a.length, b.length, 1);
  return { added, removed, churn: (added.length + removed.length) / (total * 2) };
}

/** Case/punctuation-insensitive key so cosmetic rewrites don't count. */
function canonical(line: string): string {
  return line.toLowerCase().replace(/[^a-z0-9$%. ]/g, "").replace(/\s+/g, " ").trim();
}

/* ------------------------------ noise floor -------------------------------- */

/**
 * The reason diff tools churn: they alert on all of this. We drop it before it
 * ever reaches the model or the customer.
 */
const NOISE = [
  /^\s*(cookie|we use cookies|accept all|manage preferences|privacy preference)/i,
  /^\s*(sign in|log in|sign up|get started|book a demo|contact sales|learn more|read more)\s*$/i,
  /^\s*(©|copyright|all rights reserved)/i,
  /^\s*\d+\s*(min read|minute read)\s*$/i,
  /^\s*(share|tweet|follow us|subscribe to our newsletter)/i,
  /^\s*(previous|next|page \d+|home|back to top)\s*$/i,
  /^\s*(loading|javascript|enable js)/i,
]

/**
 * Social-proof counters ("Trusted by 1,431 companies", "Join 10k+ teams") tick
 * on almost every crawl and mean nothing competitively. Matched anywhere in the
 * line rather than only at its start — the lead-in wording varies constantly.
 * Guarded on currency so a real price line is never swallowed.
 */
const VANITY_COUNTER =
  /\d[\d,.]*\s*(?:k|m|\+)?\+?\s*(customers|companies|teams|users|developers|businesses|brands|organizations|organisations)\b/i;

function isVanityCounter(line: string): boolean {
  if (/[$€£]/.test(line)) return false;
  return VANITY_COUNTER.test(line);
};

const MIN_LINE_LEN = 12;

export function denoise(lines: string[]): string[] {
  return lines.filter(
    (l) =>
      l.trim().length >= MIN_LINE_LEN &&
      !isVanityCounter(l) &&
      !NOISE.some((re) => re.test(l)),
  );
}

/* ----------------------------- significance -------------------------------- */

export interface SignificanceInput {
  kind: string;
  diff: TextDiff;
  beforeFacts?: PageFacts | null;
  afterFacts?: PageFacts | null;
}

/** Terms that reliably signal a strategic move rather than a copy tweak. */
const HIGH_SIGNAL =
  /\b(sso|saml|scim|soc\s?2|hipaa|gdpr|iso\s?27001|enterprise|acquisition|acquired|funding|series [a-d]|free (tier|plan)|per seat|per user|usage[- ]based|annual|migrat|deprecat|sunset|end of life|api|self[- ]hosted|on[- ]prem|ai agent|integration)\b/i;

/** Base weight by page type — a pricing edit outranks a blog post, always. */
const KIND_WEIGHT: Record<string, number> = {
  pricing: 45,
  changelog: 30,
  features: 28,
  homepage: 25,
  careers: 20,
  docs: 15,
  blog: 10,
  other: 12,
};

export const NOISE_FLOOR = 35;

/**
 * Scores a change 0-100. Only changes at or above NOISE_FLOOR are ever shown,
 * which is what keeps the weekly digest short enough to actually get read.
 */
export function scoreSignificance(input: SignificanceInput): number {
  const { kind, diff, beforeFacts, afterFacts } = input;
  let score = KIND_WEIGHT[kind] ?? 12;

  const added = denoise(diff.added);
  const removed = denoise(diff.removed);
  if (added.length === 0 && removed.length === 0) return 0;

  // A moved price is the single strongest signal in the product.
  if (beforeFacts && afterFacts) {
    const b = new Set(beforeFacts.prices);
    const a = new Set(afterFacts.prices);
    const priceChanged =
      [...a].some((p) => !b.has(p)) || [...b].some((p) => !a.has(p));
    if (priceChanged && kind === "pricing") score += 35;
    else if (priceChanged) score += 15;

    const bPlans = new Set(beforeFacts.planNames);
    const aPlans = new Set(afterFacts.planNames);
    if ([...aPlans].some((p) => !bPlans.has(p))) score += 18; // new tier launched
    if ([...bPlans].some((p) => !aPlans.has(p))) score += 12; // tier retired
  }

  const corpus = [...added, ...removed].join(" ");
  if (HIGH_SIGNAL.test(corpus)) score += 15;

  // Substance bonus, capped so a site redesign can't dominate the digest.
  score += Math.min(12, Math.round((added.length + removed.length) / 2));

  // A near-total rewrite is usually a template change, not a strategy change.
  if (diff.churn > 0.85) score -= 20;

  return Math.max(0, Math.min(100, score));
}

/** Compact, token-efficient rendering of a diff for the analyst model. */
export function renderDiff(diff: TextDiff, limit = 40): string {
  const added = denoise(diff.added).slice(0, limit);
  const removed = denoise(diff.removed).slice(0, limit);
  const parts: string[] = [];
  if (removed.length) parts.push(`REMOVED:\n${removed.map((l) => `- ${l}`).join("\n")}`);
  if (added.length) parts.push(`ADDED:\n${added.map((l) => `+ ${l}`).join("\n")}`);
  return parts.join("\n\n").slice(0, 6000);
}
