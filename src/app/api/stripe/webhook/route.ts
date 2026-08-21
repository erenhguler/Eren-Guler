import { NextResponse } from "next/server";
import type Stripe from "stripe";
import { eq } from "drizzle-orm";
import { db, ready } from "@/lib/db";
import { orgs } from "@/lib/db/schema";
import { stripe, syncSubscription } from "@/lib/billing";

/**
 * Stripe is the source of truth for subscription state; this endpoint is the
 * only thing that writes it. Signature verification is mandatory — without it
 * anyone could POST themselves a paid plan.
 */
export async function POST(req: Request) {
  const s = stripe();
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!s || !secret) {
    return NextResponse.json({ error: "Billing not configured." }, { status: 503 });
  }

  const signature = req.headers.get("stripe-signature");
  if (!signature) return NextResponse.json({ error: "Missing signature." }, { status: 400 });

  const payload = await req.text();
  let event: Stripe.Event;
  try {
    event = await s.webhooks.constructEventAsync(payload, signature, secret);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Invalid signature.";
    return NextResponse.json({ error: msg }, { status: 400 });
  }

  await ready();

  try {
    switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data.object;
        // Checkout completing does not by itself mean the subscription is
        // active — re-read it so we store the authoritative status.
        if (typeof session.subscription === "string") {
          const sub = await s.subscriptions.retrieve(session.subscription);
          if (!sub.metadata?.orgId && session.metadata?.orgId) {
            sub.metadata = { ...sub.metadata, orgId: session.metadata.orgId };
          }
          await syncSubscription(sub);
        }
        break;
      }

      case "customer.subscription.created":
      case "customer.subscription.updated":
      case "customer.subscription.deleted":
        await syncSubscription(event.data.object);
        break;

      case "invoice.payment_failed": {
        const invoice = event.data.object;
        const customerId =
          typeof invoice.customer === "string" ? invoice.customer : invoice.customer?.id;
        if (customerId) {
          await db
            .update(orgs)
            .set({ subscriptionStatus: "past_due" })
            .where(eq(orgs.stripeCustomerId, customerId));
        }
        break;
      }

      default:
        break; // Unhandled event types are acknowledged, not retried.
    }
  } catch (err) {
    // A 500 makes Stripe retry, which is what we want for a transient DB error.
    const msg = err instanceof Error ? err.message : "Webhook handler failed.";
    return NextResponse.json({ error: msg }, { status: 500 });
  }

  return NextResponse.json({ received: true });
}
