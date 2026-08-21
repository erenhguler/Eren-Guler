import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import {
  BattlecardSchema,
  ChangeAnalysisSchema,
  type BattlecardContent,
  type ChangeAnalysis,
} from "./battlecard";

const MODEL = process.env.RIPOSTE_MODEL || "claude-opus-5";

let _client: Anthropic | null | undefined;
function client(): Anthropic | null {
  if (_client !== undefined) return _client;
  // The SDK also resolves an `ant auth login` profile, but on a server we only
  // want the explicit key — otherwise prod silently depends on a dev's laptop.
  _client = process.env.ANTHROPIC_API_KEY ? new Anthropic() : null;
  return _client;
}

export function analystEnabled(): boolean {
  return Boolean(process.env.ANTHROPIC_API_KEY);
}

export interface OurContext {
  productName: string;
  productDomain: string;
  positioning: string;
  icp: string;
}

export interface CompetitorContext {
  name: string;
  domain: string;
  /** Extracted page copy, keyed by page kind. */
  pages: { kind: string; url: string; text: string }[];
  observedPrices: string[];
}

const SYSTEM = `You are a competitive intelligence analyst who writes sales battlecards for B2B software companies.

You are writing for account executives who will read this 30 seconds before a live call with a prospect who is also evaluating the competitor. Everything you write must be usable out loud.

Rules:
- Be specific and concrete. "Better UX" is worthless; "no bulk import, so migrating 10k records is manual" is useful.
- Ground every claim in the supplied page copy. If the evidence is not there, say it is unknown rather than inventing it.
- Be honest about competitor strengths. A battlecard that pretends the competitor is bad gets a rep ambushed on a call.
- Objection responses must be written verbatim, in the rep's voice, first person plural. No stage directions.
- Landmine questions must be genuinely damaging to the competitor and genuinely fair. Never suggest a rep say something false or misleading about a competitor.
- Never fabricate pricing. Only use prices present in the supplied copy.`;

function pagesBlock(c: CompetitorContext): string {
  return c.pages
    .map((p) => `## ${p.kind.toUpperCase()} — ${p.url}\n${p.text.slice(0, 9000)}`)
    .join("\n\n");
}

/**
 * Full battlecard generation. Falls back to a deterministic card built from the
 * extracted facts when no API key is configured, so the pipeline is always
 * exercisable end to end.
 */
export async function composeBattlecard(
  us: OurContext,
  them: CompetitorContext,
  recentChanges: { headline: string; soWhat: string | null }[] = [],
): Promise<BattlecardContent> {
  const c = client();
  if (!c) return heuristicBattlecard(us, them);

  const changesBlock = recentChanges.length
    ? `\n\n# Recent moves we detected on their site\n${recentChanges
        .map((r) => `- ${r.headline}${r.soWhat ? ` — ${r.soWhat}` : ""}`)
        .join("\n")}`
    : "";

  const prompt = `# Our product (the seller you are arming)
Name: ${us.productName}
Site: ${us.productDomain}
How we position ourselves: ${us.positioning || "(not provided — infer a neutral stance)"}
Who we sell to: ${us.icp || "(not provided)"}

# The competitor
Name: ${them.name}
Site: ${them.domain}
Prices observed on their site: ${them.observedPrices.join(", ") || "(none found)"}
${changesBlock}

# Their site copy
${pagesBlock(them)}

Write the battlecard our reps will use against ${them.name}.`;

  const res = await c.messages.parse({
    model: MODEL,
    max_tokens: 16000,
    system: SYSTEM,
    thinking: { type: "adaptive" },
    output_config: { format: zodOutputFormat(BattlecardSchema) },
    messages: [{ role: "user", content: prompt }],
  });

  return res.parsed_output ?? heuristicBattlecard(us, them);
}

/**
 * Turns raw page diffs into ranked, sales-relevant changes. Runs on every
 * refresh, so it is the hottest path in the product.
 */
export async function analyzeChanges(
  us: OurContext,
  competitorName: string,
  diffs: { kind: string; url: string; rendered: string; heuristicScore: number }[],
): Promise<ChangeAnalysis> {
  const c = client();
  if (!c) return heuristicChanges(diffs);

  const prompt = `Our product: ${us.productName} — ${us.positioning || "(no positioning provided)"}
Competitor: ${competitorName}

Below are diffs from their website since our last check. For each one that a salesperson would genuinely care about, produce an entry. Silently drop cosmetic edits, blog churn, testimonial rotation, and copy tweaks that carry no strategic signal — returning fewer, better entries is the goal.

Set affectsBattlecard=true only when the change would alter how a rep sells against them (pricing, packaging, positioning, a major capability, a market move).

${diffs
  .map(
    (d, i) =>
      `--- DIFF ${i + 1} | page type: ${d.kind} | ${d.url}\n${d.rendered}`,
  )
  .join("\n\n")}`;

  const res = await c.messages.parse({
    model: MODEL,
    max_tokens: 8000,
    system: SYSTEM,
    thinking: { type: "adaptive" },
    output_config: { effort: "medium", format: zodOutputFormat(ChangeAnalysisSchema) },
    messages: [{ role: "user", content: prompt }],
  });

  return res.parsed_output ?? heuristicChanges(diffs);
}

/* ------------------------------- fallbacks -------------------------------- */
/* Keep the product demonstrable and the pipeline testable without a key.      */

function heuristicBattlecard(us: OurContext, them: CompetitorContext): BattlecardContent {
  const hasPricing = them.observedPrices.length > 0;
  return {
    tldr: `${them.name} (${them.domain}) is tracked and crawling normally. Connect an Anthropic API key to generate the full analyst-written battlecard.`,
    theirPositioning:
      them.pages.find((p) => p.kind === "homepage")?.text.split("\n")[0]?.slice(0, 240) ??
      "Unknown.",
    theirIcp: "Requires analysis.",
    pricing: {
      model: hasPricing ? "Published pricing" : "Not published",
      summary: hasPricing
        ? `Prices found on their pricing page: ${them.observedPrices.slice(0, 8).join(", ")}.`
        : "No public prices detected — likely sales-led.",
      observedPrices: them.observedPrices,
    },
    strengths: [],
    weaknesses: [],
    whyWeWin: us.positioning
      ? [{ claim: us.positioning, proof: "From your positioning statement." }]
      : [],
    whyWeLose: [],
    objections: [],
    landmines: [],
    doNotEngage: [],
  };
}

function heuristicChanges(
  diffs: { kind: string; url: string; rendered: string; heuristicScore: number }[],
): ChangeAnalysis {
  return {
    changes: diffs.map((d) => {
      const firstAdded =
        d.rendered
          .split("\n")
          .find((l) => l.startsWith("+ "))
          ?.slice(2)
          .slice(0, 140) ?? "Content changed";
      return {
        headline: `${d.kind[0].toUpperCase()}${d.kind.slice(1)} page changed`,
        detail: firstAdded,
        soWhat: "Connect an Anthropic API key for sales-ready analysis of this change.",
        significance: d.heuristicScore,
        affectsBattlecard: d.kind === "pricing",
      };
    }),
  };
}
