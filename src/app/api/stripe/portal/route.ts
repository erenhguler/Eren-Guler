import { NextResponse } from "next/server";
import { currentPrincipal } from "@/lib/auth";
import { ensureCustomer, stripe } from "@/lib/billing";
import { appUrl } from "@/lib/url";

export async function POST(req: Request) {
  const p = await currentPrincipal();
  if (!p) return NextResponse.json({ error: "Not signed in." }, { status: 401 });

  const s = stripe();
  if (!s) {
    return NextResponse.json({ error: "Billing isn't configured." }, { status: 503 });
  }

  const customer = await ensureCustomer(p.org, p.user.email);
  const session = await s.billingPortal.sessions.create({
    customer,
    return_url: `${appUrl(req)}/app/billing`,
  });

  return NextResponse.json({ url: session.url });
}
