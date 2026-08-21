import Link from "next/link";
import { redirect } from "next/navigation";
import { currentPrincipal } from "@/lib/auth";
import { entitlement } from "@/lib/billing";
import { logoutAction } from "@/lib/actions";
import { Mark } from "@/app/page";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const p = await currentPrincipal();
  if (!p) redirect("/login");

  const ent = entitlement(p.org);

  return (
    <div className="min-h-screen flex flex-col">
      <header className="border-b border-[var(--color-line)] sticky top-0 z-40 bg-[#0b0f14]/90 backdrop-blur-md">
        <div className="mx-auto max-w-6xl px-5 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-6 min-w-0">
            <Link href="/app" className="flex items-center gap-2.5 shrink-0">
              <Mark />
              <span className="font-semibold tracking-tight">Riposte</span>
            </Link>
            <nav className="hidden sm:flex items-center gap-1 text-sm">
              <Link href="/app" className="px-2.5 py-1.5 rounded-md text-[var(--color-muted)] hover:text-white hover:bg-[var(--color-ink-2)]">
                Competitors
              </Link>
              <Link href="/app/settings" className="px-2.5 py-1.5 rounded-md text-[var(--color-muted)] hover:text-white hover:bg-[var(--color-ink-2)]">
                Positioning
              </Link>
              <Link href="/app/billing" className="px-2.5 py-1.5 rounded-md text-[var(--color-muted)] hover:text-white hover:bg-[var(--color-ink-2)]">
                Billing
              </Link>
            </nav>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            {ent.onTrial && ent.active && (
              <Link href="/app/billing" className="hidden sm:inline-flex pill border-[var(--color-accent-2)]/40 text-[var(--color-accent-2)]">
                {ent.trialDaysLeft}d left in trial
              </Link>
            )}
            <form action={logoutAction}>
              <button className="text-sm text-[var(--color-muted)] hover:text-white">Sign out</button>
            </form>
          </div>
        </div>
      </header>

      {ent.reason && (
        <div className="border-b border-[var(--color-warn)]/25 bg-[var(--color-warn)]/[0.07]">
          <div className="mx-auto max-w-6xl px-5 py-2.5 flex items-center justify-between gap-4 text-sm">
            <span className="text-[var(--color-warn)]">{ent.reason}</span>
            <Link href="/app/billing" className="btn btn-primary py-1.5 px-3 text-xs">
              {ent.active ? "Update payment" : "Choose a plan"}
            </Link>
          </div>
        </div>
      )}

      <main className="flex-1">{children}</main>
    </div>
  );
}
