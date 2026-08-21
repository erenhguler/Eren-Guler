import Link from "next/link";
import { redirect } from "next/navigation";
import { desc, eq, inArray } from "drizzle-orm";
import { currentPrincipal } from "@/lib/auth";
import { db, ready } from "@/lib/db";
import { battlecards, changes, competitors } from "@/lib/db/schema";
import { entitlement } from "@/lib/billing";
import { planFor } from "@/lib/plans";
import { addCompetitorAction } from "@/lib/actions";
import AddCompetitor from "@/components/AddCompetitor";
import { relativeTime, sigTone } from "@/lib/format";
import type { BattlecardContent } from "@/lib/battlecard";

export const dynamic = "force-dynamic";

export default async function Dashboard() {
  const p = await currentPrincipal();
  if (!p) redirect("/login");
  if (!p.org.onboardedAt) redirect("/app/onboarding");

  await ready();
  const ent = entitlement(p.org);
  const plan = planFor(p.org.plan);

  const rows = await db
    .select({ competitor: competitors, card: battlecards })
    .from(competitors)
    .leftJoin(battlecards, eq(battlecards.competitorId, competitors.id))
    .where(eq(competitors.orgId, p.org.id))
    .orderBy(desc(competitors.createdAt));

  const ids = rows.map((r) => r.competitor.id);
  const feed = ids.length
    ? await db
        .select()
        .from(changes)
        .where(inArray(changes.competitorId, ids))
        .orderBy(desc(changes.detectedAt))
        .limit(12)
    : [];

  const nameById = new Map(rows.map((r) => [r.competitor.id, r.competitor.name]));

  return (
    <div className="mx-auto max-w-6xl px-5 py-8">
      <div className="flex flex-wrap items-end justify-between gap-4 mb-7">
        <div>
          <h1 className="h-display text-3xl mb-1">Competitors</h1>
          <p className="text-sm text-[var(--color-muted)]">
            {rows.length} of {plan.competitorLimit} tracked · refreshed every{" "}
            {plan.refreshIntervalHours}h on {plan.name}
          </p>
        </div>
        {ent.active && rows.length < plan.competitorLimit && (
          <AddCompetitor action={addCompetitorAction} />
        )}
      </div>

      {rows.length === 0 ? (
        <EmptyState canAdd={ent.active} />
      ) : (
        <div className="grid lg:grid-cols-[1fr_340px] gap-6 items-start">
          <div className="grid sm:grid-cols-2 gap-4">
            {rows.map(({ competitor, card }) => {
              const content = card ? (JSON.parse(card.content) as BattlecardContent) : null;
              return (
                <Link
                  key={competitor.id}
                  href={`/app/c/${competitor.id}`}
                  className="card p-5 hover:border-[var(--color-line-2)] transition-colors group"
                >
                  <div className="flex items-start justify-between gap-3 mb-3">
                    <div className="min-w-0">
                      <div className="font-semibold truncate group-hover:text-[var(--color-accent)] transition-colors">
                        {competitor.name}
                      </div>
                      <div className="text-xs text-[var(--color-muted)] font-mono truncate">
                        {competitor.domain}
                      </div>
                    </div>
                    <span className="pill shrink-0">v{card?.version ?? 1}</span>
                  </div>
                  <p className="text-sm text-[var(--color-muted)] leading-relaxed line-clamp-3 mb-4">
                    {content?.tldr ?? "Preparing the first battlecard…"}
                  </p>
                  <div className="text-xs text-[var(--color-muted)] font-mono hairline pt-3">
                    {competitor.lastCheckedAt
                      ? `checked ${relativeTime(competitor.lastCheckedAt)}`
                      : "queued"}
                  </div>
                </Link>
              );
            })}
          </div>

          <aside className="card p-5">
            <h2 className="font-semibold mb-1">What moved</h2>
            <p className="text-xs text-[var(--color-muted)] mb-4">
              Only changes that clear the significance threshold appear here.
            </p>
            {feed.length === 0 ? (
              <p className="text-sm text-[var(--color-muted)] leading-relaxed">
                Nothing material yet. A quiet feed means your competitors have been quiet — you&rsquo;ll
                see the next real move here.
              </p>
            ) : (
              <ul className="space-y-4">
                {feed.map((c) => (
                  <li key={c.id} className="hairline pt-4 first:border-0 first:pt-0">
                    <div className="flex items-center gap-2 mb-1.5">
                      <span className={`pill ${sigTone(c.significance)}`}>{c.significance}</span>
                      <span className="text-xs text-[var(--color-muted)] truncate">
                        {nameById.get(c.competitorId)}
                      </span>
                    </div>
                    <p className="text-sm font-medium mb-1 leading-snug">{c.headline}</p>
                    {c.soWhat && (
                      <p className="text-xs text-[var(--color-muted)] leading-relaxed">{c.soWhat}</p>
                    )}
                    <p className="text-[0.68rem] text-[var(--color-muted)] font-mono mt-1.5">
                      {relativeTime(c.detectedAt)}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}

function EmptyState({ canAdd }: { canAdd: boolean }) {
  return (
    <div className="card p-10 text-center max-w-lg mx-auto mt-6">
      <h2 className="h-display text-2xl mb-2">Add your first competitor</h2>
      <p className="text-sm text-[var(--color-muted)] leading-relaxed mb-6">
        Type a domain. We&rsquo;ll find their pricing, product and changelog pages, read them, and
        write your first battlecard — usually inside a minute.
      </p>
      {canAdd ? (
        <AddCompetitor action={addCompetitorAction} autoFocus />
      ) : (
        <Link href="/app/billing" className="btn btn-primary">
          Choose a plan to start
        </Link>
      )}
    </div>
  );
}
