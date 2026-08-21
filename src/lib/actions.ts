"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import { db, ready } from "./db";
import { competitors, orgs } from "./db/schema";
import {
  createSession,
  currentPrincipal,
  destroySession,
  login as doLogin,
  signup as doSignup,
} from "./auth";
import { entitlement } from "./billing";
import { planFor } from "./plans";
import { isValidDomain, normalizeDomain } from "./crawl";
import { addCompetitor, refreshCompetitor } from "./pipeline";
import { id } from "./ids";

export interface FormState {
  error?: string;
  ok?: boolean;
}

/* ---------------------------------- auth ---------------------------------- */

export async function signupAction(_prev: FormState, form: FormData): Promise<FormState> {
  const res = await doSignup({
    email: String(form.get("email") ?? ""),
    password: String(form.get("password") ?? ""),
    name: String(form.get("name") ?? ""),
    company: String(form.get("company") ?? ""),
  });
  if (!res.ok) return { error: res.error };
  await createSession(res.user.id);
  redirect("/app/onboarding");
}

export async function loginAction(_prev: FormState, form: FormData): Promise<FormState> {
  const res = await doLogin(String(form.get("email") ?? ""), String(form.get("password") ?? ""));
  if (!res.ok) return { error: res.error };
  await createSession(res.user.id);
  redirect("/app");
}

export async function logoutAction(): Promise<void> {
  await destroySession();
  redirect("/");
}

/* -------------------------------- onboarding ------------------------------- */

export async function saveProfileAction(_prev: FormState, form: FormData): Promise<FormState> {
  const p = await currentPrincipal();
  if (!p) redirect("/login");

  const productName = String(form.get("productName") ?? "").trim();
  if (!productName) return { error: "Tell us what your product is called." };

  await db
    .update(orgs)
    .set({
      productName,
      productDomain: normalizeDomain(String(form.get("productDomain") ?? "")),
      positioning: String(form.get("positioning") ?? "").trim(),
      icp: String(form.get("icp") ?? "").trim(),
      onboardedAt: Date.now(),
    })
    .where(eq(orgs.id, p.org.id));

  revalidatePath("/app");
  redirect("/app");
}

/* ------------------------------- competitors ------------------------------- */

export async function addCompetitorAction(_prev: FormState, form: FormData): Promise<FormState> {
  const p = await currentPrincipal();
  if (!p) redirect("/login");

  const ent = entitlement(p.org);
  if (!ent.active) return { error: ent.reason ?? "Your subscription is not active." };

  const domain = normalizeDomain(String(form.get("domain") ?? ""));
  if (!isValidDomain(domain)) return { error: "Enter a valid domain, like acme.com" };

  const existing = await db
    .select({ id: competitors.id })
    .from(competitors)
    .where(eq(competitors.orgId, p.org.id));

  // Limits are enforced here, server-side, on the write path — never in the UI.
  const limit = planFor(p.org.plan).competitorLimit;
  if (existing.length >= limit) {
    return {
      error: `Your ${planFor(p.org.plan).name} plan tracks up to ${limit} competitors. Upgrade to add more.`,
    };
  }
  if (existing.length > 0) {
    const dupe = await db
      .select({ id: competitors.id })
      .from(competitors)
      .where(and(eq(competitors.orgId, p.org.id), eq(competitors.domain, domain)))
      .limit(1);
    if (dupe.length) return { error: "You're already tracking that competitor." };
  }

  try {
    await addCompetitor(p.org, domain, String(form.get("name") ?? ""));
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Could not reach that domain." };
  }

  revalidatePath("/app");
  return { ok: true };
}

export async function refreshCompetitorAction(competitorId: string): Promise<void> {
  const p = await currentPrincipal();
  if (!p) redirect("/login");
  if (!entitlement(p.org).active) return;

  await ready();
  const [c] = await db
    .select()
    .from(competitors)
    .where(and(eq(competitors.id, competitorId), eq(competitors.orgId, p.org.id)))
    .limit(1);
  if (!c) return;

  await refreshCompetitor(p.org, c);
  revalidatePath(`/app/c/${competitorId}`);
  revalidatePath("/app");
}

export async function deleteCompetitorAction(competitorId: string): Promise<void> {
  const p = await currentPrincipal();
  if (!p) redirect("/login");

  await ready();
  await db
    .delete(competitors)
    .where(and(eq(competitors.id, competitorId), eq(competitors.orgId, p.org.id)));
  revalidatePath("/app");
  redirect("/app");
}

export async function rotateShareLinkAction(competitorId: string): Promise<void> {
  const p = await currentPrincipal();
  if (!p) redirect("/login");

  await ready();
  await db
    .update(competitors)
    .set({ shareToken: id("share", 24).split("_")[1] })
    .where(and(eq(competitors.id, competitorId), eq(competitors.orgId, p.org.id)));
  revalidatePath(`/app/c/${competitorId}`);
}

export async function toggleShareAction(competitorId: string, enabled: boolean): Promise<void> {
  const p = await currentPrincipal();
  if (!p) redirect("/login");

  await ready();
  await db
    .update(competitors)
    .set({ shareEnabled: enabled })
    .where(and(eq(competitors.id, competitorId), eq(competitors.orgId, p.org.id)));
  revalidatePath(`/app/c/${competitorId}`);
}
