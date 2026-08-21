import { and, desc, eq, gte } from "drizzle-orm";
import { db, ready } from "./db";
import {
  battlecards,
  battlecardVersions,
  changes,
  competitors,
  orgs,
  snapshots,
  sources,
  type Competitor,
  type Org,
} from "./db/schema";
import { id } from "./ids";
import {
  discoverSources,
  extractFacts,
  extractText,
  fetchPage,
  guessName,
  hashText,
  type PageFacts,
} from "./crawl";
import { NOISE_FLOOR, diffText, renderDiff, scoreSignificance } from "./diff";
import { analyzeChanges, composeBattlecard, type OurContext } from "./analyst";
import {
  emptyBattlecard,
  summarizeCardDelta,
  type BattlecardContent,
} from "./battlecard";
import { planFor } from "./plans";

export function ourContext(org: Org): OurContext {
  return {
    productName: org.productName || org.name,
    productDomain: org.productDomain || "",
    positioning: org.positioning || "",
    icp: org.icp || "",
  };
}

/* ------------------------------- onboarding -------------------------------- */

/**
 * Adds a competitor and takes the first pass: discover pages, crawl them, and
 * write an initial battlecard. Runs inline so a new user sees a real card on
 * their first visit rather than an empty "we'll email you" state.
 */
export async function addCompetitor(
  org: Org,
  domain: string,
  providedName?: string,
): Promise<Competitor> {
  await ready();

  const competitorId = id("cmp");
  const discovered = await discoverSources(domain);

  // Name the competitor from their own homepage <title> when possible.
  let name = providedName?.trim() || "";
  const home = discovered.find((d) => d.kind === "homepage");
  if (!name && home) {
    const page = await fetchPage(home.url);
    name = guessName(domain, page.html ? extractFacts(page.html, "").title : undefined);
  }
  if (!name) name = guessName(domain);

  await db.insert(competitors).values({
    id: competitorId,
    orgId: org.id,
    name,
    domain,
    shareToken: id("share", 24).split("_")[1],
    shareEnabled: true,
    status: "pending",
    createdAt: Date.now(),
  });

  await db.insert(sources).values(
    discovered.map((d) => ({
      id: id("src"),
      competitorId,
      url: d.url,
      kind: d.kind,
      enabled: true,
      createdAt: Date.now(),
    })),
  );

  await db.insert(battlecards).values({
    id: id("bc"),
    competitorId,
    version: 1,
    content: JSON.stringify(emptyBattlecard(name)),
    generatedAt: Date.now(),
  });

  const [created] = await db
    .select()
    .from(competitors)
    .where(eq(competitors.id, competitorId))
    .limit(1);

  await refreshCompetitor(org, created, { initial: true });

  const [fresh] = await db
    .select()
    .from(competitors)
    .where(eq(competitors.id, competitorId))
    .limit(1);
  return fresh;
}

/* --------------------------------- refresh --------------------------------- */

export interface RefreshResult {
  competitorId: string;
  crawled: number;
  changesFound: number;
  battlecardUpdated: boolean;
  error?: string;
}

/**
 * One full cycle for a competitor: crawl every enabled source, diff against the
 * last snapshot, score, hand the survivors to the analyst, and regenerate the
 * battlecard when something material moved.
 */
export async function refreshCompetitor(
  org: Org,
  competitor: Competitor,
  opts: { initial?: boolean } = {},
): Promise<RefreshResult> {
  await ready();
  const result: RefreshResult = {
    competitorId: competitor.id,
    crawled: 0,
    changesFound: 0,
    battlecardUpdated: false,
  };

  const srcs = await db
    .select()
    .from(sources)
    .where(and(eq(sources.competitorId, competitor.id), eq(sources.enabled, true)));

  const pending: {
    kind: string;
    url: string;
    rendered: string;
    heuristicScore: number;
    sourceId: string;
  }[] = [];
  const corpus: { kind: string; url: string; text: string }[] = [];
  const allPrices = new Set<string>();

  for (const src of srcs) {
    const page = await fetchPage(src.url);

    if (!page.html) {
      await db
        .update(sources)
        .set({ lastStatus: page.status, lastError: page.error, lastFetchedAt: Date.now() })
        .where(eq(sources.id, src.id));
      continue;
    }

    result.crawled++;
    const text = extractText(page.html);
    const facts = extractFacts(page.html, text);
    facts.prices.forEach((p) => allPrices.add(p));
    corpus.push({ kind: src.kind, url: src.url, text });

    const hash = hashText(text);
    const [previous] = await db
      .select()
      .from(snapshots)
      .where(eq(snapshots.sourceId, src.id))
      .orderBy(desc(snapshots.capturedAt))
      .limit(1);

    await db
      .update(sources)
      .set({ lastStatus: page.status, lastError: null, lastFetchedAt: Date.now() })
      .where(eq(sources.id, src.id));

    // Unchanged pages cost nothing beyond the fetch — no storage, no analysis.
    if (previous && previous.contentHash === hash) continue;

    await db.insert(snapshots).values({
      id: id("snp"),
      sourceId: src.id,
      contentHash: hash,
      text,
      facts: JSON.stringify(facts),
      capturedAt: Date.now(),
    });

    if (!previous) continue; // First capture is a baseline, never a "change".

    const diff = diffText(previous.text, text);
    const score = scoreSignificance({
      kind: src.kind,
      diff,
      beforeFacts: safeFacts(previous.facts),
      afterFacts: facts,
    });

    // The noise floor is the product. Everything below it is never surfaced.
    if (score < NOISE_FLOOR) continue;

    pending.push({
      kind: src.kind,
      url: src.url,
      rendered: renderDiff(diff),
      heuristicScore: score,
      sourceId: src.id,
    });
  }

  let needsCard = Boolean(opts.initial);

  if (pending.length > 0) {
    const analysis = await analyzeChanges(ourContext(org), competitor.name, pending);
    for (let i = 0; i < analysis.changes.length; i++) {
      const c = analysis.changes[i];
      const src = pending[Math.min(i, pending.length - 1)];
      if (c.significance < NOISE_FLOOR) continue;

      await db.insert(changes).values({
        id: id("chg"),
        competitorId: competitor.id,
        sourceId: src.sourceId,
        kind: src.kind,
        significance: Math.round(c.significance),
        headline: c.headline,
        detail: c.detail,
        soWhat: c.soWhat,
        diffAdded: src.rendered.slice(0, 4000),
        diffRemoved: null,
        detectedAt: Date.now(),
      });
      result.changesFound++;
      if (c.affectsBattlecard) needsCard = true;
    }
  }

  if (needsCard && corpus.length > 0) {
    await regenerateBattlecard(org, competitor, corpus, [...allPrices]);
    result.battlecardUpdated = true;
  }

  await db
    .update(competitors)
    .set({ lastCheckedAt: Date.now(), status: result.crawled > 0 ? "ready" : "error" })
    .where(eq(competitors.id, competitor.id));

  return result;
}

function safeFacts(raw: string | null): PageFacts | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as PageFacts;
  } catch {
    return null;
  }
}

async function regenerateBattlecard(
  org: Org,
  competitor: Competitor,
  corpus: { kind: string; url: string; text: string }[],
  prices: string[],
): Promise<void> {
  const recent = await db
    .select({ headline: changes.headline, soWhat: changes.soWhat })
    .from(changes)
    .where(
      and(
        eq(changes.competitorId, competitor.id),
        gte(changes.detectedAt, Date.now() - 90 * 24 * 60 * 60 * 1000),
      ),
    )
    .orderBy(desc(changes.detectedAt))
    .limit(12);

  const content = await composeBattlecard(
    ourContext(org),
    { name: competitor.name, domain: competitor.domain, pages: corpus, observedPrices: prices },
    recent,
  );

  const [existing] = await db
    .select()
    .from(battlecards)
    .where(eq(battlecards.competitorId, competitor.id))
    .limit(1);

  const nextVersion = (existing?.version ?? 0) + 1;
  const summary = existing
    ? summarizeCardDelta(JSON.parse(existing.content) as BattlecardContent, content)
    : "Initial battlecard";

  if (existing) {
    await db
      .update(battlecards)
      .set({ content: JSON.stringify(content), version: nextVersion, generatedAt: Date.now() })
      .where(eq(battlecards.competitorId, competitor.id));
  } else {
    await db.insert(battlecards).values({
      id: id("bc"),
      competitorId: competitor.id,
      version: nextVersion,
      content: JSON.stringify(content),
      generatedAt: Date.now(),
    });
  }

  await db.insert(battlecardVersions).values({
    id: id("bcv"),
    competitorId: competitor.id,
    version: nextVersion,
    content: JSON.stringify(content),
    changeSummary: summary,
    createdAt: Date.now(),
  });
}

/* ------------------------------ scheduled run ------------------------------ */

/**
 * Cron entry point. Only refreshes orgs whose plan interval has elapsed, which
 * is what makes the refresh cadence a real, enforceable plan differentiator.
 */
export async function refreshDue(limit = 25): Promise<RefreshResult[]> {
  await ready();
  const rows = await db
    .select({ competitor: competitors, org: orgs })
    .from(competitors)
    .innerJoin(orgs, eq(orgs.id, competitors.orgId));

  const results: RefreshResult[] = [];
  for (const { competitor, org } of rows) {
    if (results.length >= limit) break;

    const active =
      org.subscriptionStatus === "active" ||
      org.subscriptionStatus === "past_due" ||
      (org.subscriptionStatus === "trialing" && (org.trialEndsAt ?? 0) > Date.now());
    if (!active) continue;

    const intervalMs = planFor(org.plan).refreshIntervalHours * 60 * 60 * 1000;
    if (competitor.lastCheckedAt && Date.now() - competitor.lastCheckedAt < intervalMs) continue;

    try {
      results.push(await refreshCompetitor(org, competitor));
    } catch (err) {
      results.push({
        competitorId: competitor.id,
        crawled: 0,
        changesFound: 0,
        battlecardUpdated: false,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }
  return results;
}
