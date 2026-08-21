import { NextResponse } from "next/server";
import { currentPrincipal } from "@/lib/auth";
import { billingEnabled, ensureCustomer, priceIdFor, stripe } from "@/lib/billing";
import { PLANS, type PlanId } from "@/lib/plans";
import { appUrl } from "@/lib/url";

export async function POST(req: Request) {
  const p = await currentPrincipal();
  if (!p) return NextResponse.json({ error: "Not signed in." }, { status: 401 });

  const s = stripe();
  if (!s || !billingEnabled()) {
    return NextResponse.json(
      { error: "Billing isn't configured on this deployment yet." },
      { status: 503 },
    );
  }

  const { planId } = (await req.json()) as { planId?: PlanId };
  const plan = planId ? PLANS[planId] : undefined;
  if (!plan || plan.id === "trial") {
    return NextResponse.json({ error: "Unknown plan." }, { status: 400 });
  }

  const price = priceIdFor(plan);
  if (!price) {
    return NextResponse.json(
      { error: `No Stripe price configured for ${plan.name}.` },
      { status: 503 },
    );
  }

  const customer = await ensureCustomer(p.org, p.user.email);
  const base = appUrl(req);

  const session = await s.checkout.sessions.create({
    mode: "subscription",
    customer,
    line_items: [{ price, quantity: 1 }],
    allow_promotion_codes: true,
    // orgId on the subscription is what the webhook keys off — without it we
    // could not attribute an incoming event to a tenant.
    subscription_data: { metadata: { orgId: p.org.id } },
    metadata: { orgId: p.org.id },
    success_url: `${base}/app/billing?checkout=success`,
    cancel_url: `${base}/app/billing?checkout=cancelled`,
  });

  return NextResponse.json({ url: session.url });
}
