export type PlanId = "trial" | "starter" | "team" | "scale";

export interface Plan {
  id: PlanId;
  name: string;
  /** Monthly price in USD cents. */
  price: number;
  tagline: string;
  competitorLimit: number;
  seatLimit: number;
  refreshIntervalHours: number;
  features: string[];
  /** Stripe Price ID, injected from env so the same build works in test + live. */
  stripePriceEnv?: string;
}

export const TRIAL_DAYS = 14;

export const PLANS: Record<PlanId, Plan> = {
  trial: {
    id: "trial",
    name: "Trial",
    price: 0,
    tagline: `${TRIAL_DAYS} days, no card required`,
    competitorLimit: 3,
    seatLimit: 3,
    refreshIntervalHours: 24,
    features: ["3 competitors", "Full battlecards", "Daily refresh"],
  },
  starter: {
    id: "starter",
    name: "Starter",
    price: 9900,
    tagline: "For founder-led sales",
    competitorLimit: 5,
    seatLimit: 3,
    refreshIntervalHours: 24,
    stripePriceEnv: "STRIPE_PRICE_STARTER",
    features: [
      "5 competitors tracked",
      "3 seats",
      "Daily refresh",
      "Public battlecard links for reps",
      "Weekly intel digest",
    ],
  },
  team: {
    id: "team",
    name: "Team",
    price: 29900,
    tagline: "For a sales team that competes daily",
    competitorLimit: 15,
    seatLimit: 15,
    refreshIntervalHours: 12,
    stripePriceEnv: "STRIPE_PRICE_TEAM",
    features: [
      "15 competitors tracked",
      "15 seats",
      "Twice-daily refresh",
      "Objection handling + landmines",
      "Version history & change log",
      "Weekly intel digest",
    ],
  },
  scale: {
    id: "scale",
    name: "Scale",
    price: 79900,
    tagline: "For a full competitive program",
    competitorLimit: 50,
    seatLimit: 100,
    refreshIntervalHours: 6,
    stripePriceEnv: "STRIPE_PRICE_SCALE",
    features: [
      "50 competitors tracked",
      "Unlimited seats",
      "6-hour refresh",
      "Priority analysis queue",
      "API access",
      "Weekly intel digest",
    ],
  },
};

export const PAID_PLANS: Plan[] = [PLANS.starter, PLANS.team, PLANS.scale];

export function planFor(planId: string | null | undefined): Plan {
  return PLANS[(planId as PlanId) ?? "trial"] ?? PLANS.trial;
}

export function formatPrice(cents: number): string {
  return `$${(cents / 100).toLocaleString("en-US", { maximumFractionDigits: 0 })}`;
}
