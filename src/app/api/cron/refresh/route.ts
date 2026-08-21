import { NextResponse } from "next/server";
import { refreshDue } from "@/lib/pipeline";

export const maxDuration = 300;

/**
 * Scheduled crawl. Protected by a shared secret so the endpoint can't be used
 * to burn the analysis budget. Vercel Cron sends the same header.
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (secret) {
    const auth = req.headers.get("authorization");
    if (auth !== `Bearer ${secret}`) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }
  }

  const started = Date.now();
  const results = await refreshDue();

  return NextResponse.json({
    ok: true,
    ms: Date.now() - started,
    refreshed: results.length,
    changes: results.reduce((n, r) => n + r.changesFound, 0),
    cardsUpdated: results.filter((r) => r.battlecardUpdated).length,
    errors: results.filter((r) => r.error).map((r) => ({ id: r.competitorId, error: r.error })),
  });
}
