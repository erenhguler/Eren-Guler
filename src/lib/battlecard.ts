import { z } from "zod";

/**
 * The artifact reps actually open before a competitive call. Every field is
 * here because it answers a question a rep gets asked out loud — nothing is
 * decorative, because anything decorative is what makes a battlecard go unread.
 */
export const BattlecardSchema = z.object({
  /** Two sentences a rep can read 30 seconds before the call. */
  tldr: z.string(),
  theirPositioning: z.string(),
  theirIcp: z.string(),
  pricing: z.object({
    model: z.string(),
    summary: z.string(),
    observedPrices: z.array(z.string()),
  }),
  strengths: z.array(z.string()),
  weaknesses: z.array(z.string()),
  whyWeWin: z.array(z.object({ claim: z.string(), proof: z.string() })),
  whyWeLose: z.array(z.object({ risk: z.string(), mitigation: z.string() })),
  /** Verbatim rep responses to the objections this competitor generates. */
  objections: z.array(z.object({ objection: z.string(), response: z.string() })),
  /** Questions that quietly expose their weaknesses. The Klue/Crayon staple. */
  landmines: z.array(z.object({ question: z.string(), why: z.string() })),
  /** Where we genuinely lose — telling reps to walk saves pipeline hygiene. */
  doNotEngage: z.array(z.string()),
});

export type BattlecardContent = z.infer<typeof BattlecardSchema>;

export const ChangeAnalysisSchema = z.object({
  changes: z.array(
    z.object({
      headline: z.string(),
      detail: z.string(),
      /** The sales consequence. This is the whole product in one field. */
      soWhat: z.string(),
      significance: z.number().min(0).max(100),
      /** True when the battlecard itself needs regenerating, not just a log entry. */
      affectsBattlecard: z.boolean(),
    }),
  ),
});

export type ChangeAnalysis = z.infer<typeof ChangeAnalysisSchema>;

export function emptyBattlecard(name: string): BattlecardContent {
  return {
    tldr: `We're still gathering intelligence on ${name}. The first full battlecard lands after the initial crawl completes.`,
    theirPositioning: "Analysis pending.",
    theirIcp: "Analysis pending.",
    pricing: { model: "Unknown", summary: "Not yet analyzed.", observedPrices: [] },
    strengths: [],
    weaknesses: [],
    whyWeWin: [],
    whyWeLose: [],
    objections: [],
    landmines: [],
    doNotEngage: [],
  };
}

/** Stable, human-readable summary of what moved between two card versions. */
export function summarizeCardDelta(
  before: BattlecardContent,
  after: BattlecardContent,
): string {
  const parts: string[] = [];
  const countDelta = (label: string, a: unknown[], b: unknown[]) => {
    if (b.length !== a.length) parts.push(`${label} ${a.length} → ${b.length}`);
  };
  if (before.tldr !== after.tldr) parts.push("summary rewritten");
  if (before.pricing.summary !== after.pricing.summary) parts.push("pricing updated");
  countDelta("objections", before.objections, after.objections);
  countDelta("landmines", before.landmines, after.landmines);
  countDelta("weaknesses", before.weaknesses, after.weaknesses);
  return parts.length ? parts.join(", ") : "minor refinements";
}
