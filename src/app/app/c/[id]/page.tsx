import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { and, desc, eq } from "drizzle-orm";
import { currentPrincipal } from "@/lib/auth";
import { db, ready } from "@/lib/db";
import { battlecards, battlecardVersions, changes, competitors, sources } from "@/lib/db/schema";
import BattlecardView from "@/components/BattlecardView";
import CompetitorActions from "@/components/CompetitorActions";
import { relativeTime, sigTone } from "@/lib/format";
import { emptyBattlecard, type BattlecardContent } from "@/lib/battlecard";

export const dynamic = "force-dynamic";

export default async function CompetitorPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const p = await currentPrincipal();
  if (!p) redirect("/login");

  await ready();
  const [competitor] = await db
    .select()
    .from(competitors)
    .where(and(eq(competitors.id, id), eq(competitors.orgId, p.org.id)))
    .limit(1);
  if (!competitor) notFound();

  const [card] = await db
    .select()
    .from(battlecards)
    .where(eq(battlecards.competitorId, id))
    .limit(1);

  const [feed, history, srcs] = await Promise.all([
    db.select().from(changes).where(eq(changes.competitorId, id)).orderBy(desc(changes.detectedAt)).limit(20),
    db
      .select({
        version: battlecardVersions.version,
        changeSummary: battlecardVersions.changeSummary,
        createdAt: battlecardVersions.createdAt,
      })
      .from(battlecardVersions)
      .where(eq(battlecardVersions.competitorId, id))
      .orderBy(desc(battlecardVersions.version))
      .limit(10),
    db.select().from(sources).where(eq(sources.competitorId, id)),
  ]);

  const content: BattlecardContent = card
    ? (JSON.parse(card.content) as BattlecardContent)
    : emptyBattlecard(competitor.name);

  const shareUrl = `/b/${competitor.shareToken}`;

  return (
    <div className="mx-auto max-w-6xl px-5 py-8">
      <Link href="/app" className="text-sm text-[var(--color-muted)] hover:text-white mb-5 inline-block">
        ← Competitors
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-4 mb-7">
        <div>
          <h1 className="h-display text-3xl mb-1">{competitor.name}</h1>
          <p className="text-sm text-[var(--color-muted)] font-mono">
            <a
              href={`https://${competitor.domain}`}
              target="_blank"
              rel="noreferrer noopener"
              className="hover:text-white"
            >
              {competitor.domain} ↗
            </a>
            {" · "}v{card?.version ?? 1}
            {competitor.lastCheckedAt && ` · checked ${relativeTime(competitor.lastCheckedAt)}`}
          </p>
        </div>
        <CompetitorActions
          competitorId={competitor.id}
          shareUrl={shareUrl}
          shareEnabled={competitor.shareEnabled}
        />
      </div>

      <div className="grid lg:grid-cols-[1fr_320px] gap-6 items-start">
        <BattlecardView card={content} />

        <div className="space-y-5">
          <aside className="card p-5">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--color-muted)] mb-3">
              Recent moves
            </h3>
            {feed.length === 0 ? (
              <p className="text-sm text-[var(--color-muted)] leading-relaxed">
                No material changes detected yet.
              </p>
            ) : (
              <ul className="space-y-4">
                {feed.map((c) => (
                  <li key={c.id} className="hairline pt-4 first:border-0 first:pt-0">
                    <div className="flex items-center gap-2 mb-1.5">
                      <span className={`pill ${sigTone(c.significance)}`}>{c.significance}</span>
                      <span className="text-[0.68rem] text-[var(--color-muted)] font-mono">
                        {c.kind} · {relativeTime(c.detectedAt)}
                      </span>
                    </div>
                    <p className="text-sm font-medium leading-snug mb-1">{c.headline}</p>
                    {c.soWhat && (
                      <p className="text-xs text-[var(--color-muted)] leading-relaxed">
                        <span className="text-[var(--color-fg)]">So what:</span> {c.soWhat}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </aside>

          <aside className="card p-5">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--color-muted)] mb-3">
              Pages watched
            </h3>
            <ul className="space-y-2">
              {srcs.map((s) => (
                <li key={s.id} className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-mono text-[var(--color-muted)] truncate">{s.kind}</span>
                  <span
                    className={
                      s.lastError ? "text-[var(--color-bad)]" : "text-[var(--color-good)]"
                    }
                    title={s.lastError ?? undefined}
                  >
                    {s.lastError ? "error" : "ok"}
                  </span>
                </li>
              ))}
            </ul>
          </aside>

          {history.length > 0 && (
            <aside className="card p-5">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--color-muted)] mb-3">
                Card history
              </h3>
              <ul className="space-y-2.5">
                {history.map((h) => (
                  <li key={h.version} className="text-xs">
                    <span className="font-mono text-[var(--color-muted)]">v{h.version}</span>
                    <span className="text-[var(--color-muted)]"> · {relativeTime(h.createdAt)}</span>
                    {h.changeSummary && <p className="text-[var(--color-muted)]">{h.changeSummary}</p>}
                  </li>
                ))}
              </ul>
            </aside>
          )}
        </div>
      </div>
    </div>
  );
}
