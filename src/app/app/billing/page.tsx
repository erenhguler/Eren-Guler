import { redirect } from "next/navigation";
import { currentPrincipal } from "@/lib/auth";
import { billingEnabled, entitlement } from "@/lib/billing";
import { PAID_PLANS, formatPrice } from "@/lib/plans";
import BillingActions from "@/components/BillingActions";

export const dynamic = "force-dynamic";

export default async function BillingPage({
  searchParams,
}: {
  searchParams: Promise<{ checkout?: string }>;
}) {
  const p = await currentPrincipal();
  if (!p) redirect("/login");

  const { checkout } = await searchParams;
  const ent = entitlement(p.org);
  const configured = billingEnabled();

  return (
    <div className="mx-auto max-w-5xl px-5 py-9">
      <h1 className="h-display text-3xl mb-2">Billing</h1>
      <p className="text-[var(--color-muted)] mb-7 text-sm">
        {ent.onTrial && ent.active
          ? `You're on a free trial with ${ent.trialDaysLeft} day${ent.trialDaysLeft === 1 ? "" : "s"} left.`
          : ent.status === "active"
            ? `You're on the ${ent.plan.name} plan.`
            : "Choose a plan to keep your battlecards current."}
      </p>

      {checkout === "success" && (
        <Banner tone="good">
          Payment received — your plan is active. It can take a few seconds for Stripe to confirm;
          refresh if this page still shows a trial.
        </Banner>
      )}
      {checkout === "cancelled" && <Banner tone="warn">Checkout cancelled. Nothing was charged.</Banner>}
      {!configured && (
        <Banner tone="warn">
          Stripe isn&rsquo;t configured on this deployment. Set <code>STRIPE_SECRET_KEY</code> and the
          price IDs to enable checkout — everything else works on the trial in the meantime.
        </Banner>
      )}

      <div className="grid md:grid-cols-3 gap-4 items-start mt-6">
        {PAID_PLANS.map((plan) => {
          const current = ent.status === "active" && p.org.plan === plan.id;
          return (
            <div
              key={plan.id}
              className={`card p-6 ${current ? "border-[var(--color-good)]/45" : plan.id === "team" ? "border-[var(--color-accent)]/40" : ""}`}
            >
              <div className="flex items-center justify-between mb-1">
                <span className="font-semibold text-lg">{plan.name}</span>
                {current && (
                  <span className="pill border-[var(--color-good)]/40 text-[var(--color-good)]">
                    Current
                  </span>
                )}
              </div>
              <div className="text-xs text-[var(--color-muted)] mb-4">{plan.tagline}</div>
              <div className="flex items-baseline gap-1 mb-5">
                <span className="h-display text-3xl">{formatPrice(plan.price)}</span>
                <span className="text-sm text-[var(--color-muted)]">/mo</span>
              </div>

              <BillingActions
                planId={plan.id}
                current={current}
                configured={configured}
                hasSubscription={Boolean(p.org.stripeCustomerId)}
              />

              <ul className="space-y-2 mt-5">
                {plan.features.map((f) => (
                  <li key={f} className="flex gap-2.5 text-sm text-[var(--color-muted)]">
                    <span className="text-[var(--color-good)] mt-0.5 shrink-0">✓</span>
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>

      {p.org.currentPeriodEnd && ent.status === "active" && (
        <p className="text-sm text-[var(--color-muted)] mt-7">
          {p.org.cancelAtPeriodEnd ? "Access ends" : "Renews"} on{" "}
          {new Date(p.org.currentPeriodEnd).toLocaleDateString("en-US", {
            month: "long",
            day: "numeric",
            year: "numeric",
          })}
          .
        </p>
      )}
    </div>
  );
}

function Banner({ tone, children }: { tone: "good" | "warn"; children: React.ReactNode }) {
  const cls =
    tone === "good"
      ? "border-[var(--color-good)]/30 bg-[var(--color-good)]/[0.07] text-[var(--color-good)]"
      : "border-[var(--color-warn)]/30 bg-[var(--color-warn)]/[0.07] text-[var(--color-warn)]";
  return <div className={`rounded-lg border px-4 py-3 text-sm mb-4 ${cls}`}>{children}</div>;
}
