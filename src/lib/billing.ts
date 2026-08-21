import Stripe from "stripe";
import { eq } from "drizzle-orm";
import { db } from "./db";
import { orgs, type Org } from "./db/schema";
import { PLANS, planFor, type Plan, type PlanId } from "./plans";

/**
 * Stripe is optional at build/dev time. Every call site handles `null` so the
 * product is fully usable (on trial) before billing is configured.
 */
let _stripe: Stripe | null | undefined;
export function stripe(): Stripe | null {
  if (_stripe !== undefined) return _stripe;
  const key = process.env.STRIPE_SECRET_KEY;
  _stripe = key ? new Stripe(key, { apiVersion: "2024-12-18.acacia" as Stripe.LatestApiVersion }) : null;
  return _stripe;
}

export function billingEnabled(): boolean {
  return Boolean(process.env.STRIPE_SECRET_KEY);
}

export function priceIdFor(plan: Plan): string | null {
  if (!plan.stripePriceEnv) return null;
  return process.env[plan.stripePriceEnv] ?? null;
}

/* ------------------------------- entitlements ------------------------------ */

export interface Entitlement {
  /** Whether the org may use the product right now. */
  active: boolean;
  plan: Plan;
  status: Org["subscriptionStatus"];
  onTrial: boolean;
  trialDaysLeft: number;
  /** Present when `active` is false — shown verbatim in the paywall. */
  reason?: string;
}

const DAY = 24 * 60 * 60 * 1000;

/**
 * Single source of truth for "can this org do things". Derived from stored
 * Stripe state, never from the client. Read it on every gated path.
 */
export function entitlement(org: Org): Entitlement {
  const plan = planFor(org.plan);
  const status = org.subscriptionStatus;

  if (status === "active") {
    return { active: true, plan, status, onTrial: false, trialDaysLeft: 0 };
  }

  if (status === "trialing") {
    const endsAt = org.trialEndsAt ?? 0;
    const msLeft = endsAt - Date.now();
    const daysLeft = Math.max(0, Math.ceil(msLeft / DAY));
    if (msLeft > 0) {
      return { active: true, plan, status, onTrial: true, trialDaysLeft: daysLeft };
    }
    return {
      active: false,
      plan,
      status,
      onTrial: true,
      trialDaysLeft: 0,
      reason: "Your free trial has ended. Choose a plan to keep your battlecards current.",
    };
  }

  if (status === "past_due") {
    // Deliberately still active: dunning wins back more revenue than a hard lock.
    return {
      active: true,
      plan,
      status,
      onTrial: false,
      trialDaysLeft: 0,
      reason: "Your last payment failed. Update your card to avoid losing access.",
    };
  }

  return {
    active: false,
    plan,
    status,
    onTrial: false,
    trialDaysLeft: 0,
    reason:
      status === "canceled"
        ? "Your subscription was canceled. Reactivate to bring your battlecards back up to date."
        : "Your subscription is not active yet. Complete checkout to continue.",
  };
}

/* --------------------------- webhook state syncing -------------------------- */

/** Maps a Stripe price back to our plan so the webhook is the source of truth. */
export function planFromPriceId(priceId: string | null | undefined): PlanId | null {
  if (!priceId) return null;
  for (const plan of Object.values(PLANS)) {
    if (plan.stripePriceEnv && process.env[plan.stripePriceEnv] === priceId) return plan.id;
  }
  return null;
}

const STATUS_MAP: Record<string, Org["subscriptionStatus"]> = {
  active: "active",
  trialing: "active", // A Stripe-side trial is a paid-intent trial; treat as active.
  past_due: "past_due",
  unpaid: "past_due",
  canceled: "canceled",
  incomplete: "incomplete",
  incomplete_expired: "canceled",
  paused: "canceled",
};

export async function syncSubscription(sub: Stripe.Subscription): Promise<void> {
  const orgId = sub.metadata?.orgId;
  if (!orgId) return;

  const item = sub.items.data[0];
  const plan = planFromPriceId(item?.price?.id);
  const periodEnd =
    (item as unknown as { current_period_end?: number })?.current_period_end ??
    (sub as unknown as { current_period_end?: number }).current_period_end ??
    null;

  await db
    .update(orgs)
    .set({
      stripeSubscriptionId: sub.id,
      stripeCustomerId: typeof sub.customer === "string" ? sub.customer : sub.customer.id,
      subscriptionStatus: STATUS_MAP[sub.status] ?? "incomplete",
      ...(plan ? { plan } : {}),
      currentPeriodEnd: periodEnd ? periodEnd * 1000 : null,
      cancelAtPeriodEnd: Boolean(sub.cancel_at_period_end),
    })
    .where(eq(orgs.id, orgId));
}

/** Ensures the org has a Stripe customer, creating one on first checkout. */
export async function ensureCustomer(org: Org, email: string): Promise<string> {
  const s = stripe();
  if (!s) throw new Error("Stripe is not configured.");
  if (org.stripeCustomerId) return org.stripeCustomerId;

  const customer = await s.customers.create({
    email,
    name: org.name,
    metadata: { orgId: org.id },
  });
  await db.update(orgs).set({ stripeCustomerId: customer.id }).where(eq(orgs.id, org.id));
  return customer.id;
}
