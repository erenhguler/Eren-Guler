import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { and, eq } from "drizzle-orm";
import { db, ready } from "@/lib/db";
import { battlecards, competitors } from "@/lib/db/schema";
import BattlecardView from "@/components/BattlecardView";
import { relativeTime } from "@/lib/format";
import { emptyBattlecard, type BattlecardContent } from "@/lib/battlecard";
import { Mark } from "@/app/page";

export const dynamic = "force-dynamic";

/** Share links must never be indexed — they carry a company's sales strategy. */
export const metadata: Metadata = { robots: { index: false, follow: false } };

async function load(token: string) {
  await ready();
  const [competitor] = await db
    .select()
    .from(competitors)
    .where(and(eq(competitors.shareToken, token), eq(competitors.shareEnabled, true)))
    .limit(1);
  if (!competitor) return null;

  const [card] = await db
    .select()
    .from(battlecards)
    .where(eq(battlecards.competitorId, competitor.id))
    .limit(1);

  return { competitor, card };
}

export default async function SharedCard({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const data = await load(token);
  if (!data) notFound();

  const { competitor, card } = data;
  const content: BattlecardContent = card
    ? (JSON.parse(card.content) as BattlecardContent)
    : emptyBattlecard(competitor.name);

  return (
    <div className="min-h-screen">
      <header className="border-b border-[var(--color-line)]">
        <div className="mx-auto max-w-4xl px-5 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Mark />
            <span className="font-semibold tracking-tight text-sm">Riposte</span>
          </div>
          <span className="pill">Live battlecard</span>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-5 py-9">
        <div className="mb-7">
          <h1 className="h-display text-3xl mb-1">vs. {competitor.name}</h1>
          <p className="text-sm text-[var(--color-muted)] font-mono">
            {competitor.domain} · v{card?.version ?? 1}
            {card && ` · updated ${relativeTime(card.generatedAt)}`}
          </p>
        </div>

        <BattlecardView card={content} />

        <p className="text-xs text-[var(--color-muted)] mt-8 text-center leading-relaxed">
          This card updates itself. Bookmark the link rather than saving a copy —
          a copy is stale the moment they change their pricing page.
        </p>
      </main>
    </div>
  );
}
