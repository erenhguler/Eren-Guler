/**
 * Seeds a realistic demo account so the product can be evaluated in one command
 * without waiting on a live crawl or an API key.
 *
 *   npm run seed   →  demo@riposte.app / demo1234
 */
import { db, ready } from "../src/lib/db";
import {
  battlecardVersions,
  battlecards,
  changes,
  competitors,
  orgs,
  sources,
  users,
} from "../src/lib/db/schema";
import { hashPassword } from "../src/lib/auth";
import { id } from "../src/lib/ids";
import type { BattlecardContent } from "../src/lib/battlecard";
import { eq } from "drizzle-orm";

const EMAIL = "demo@riposte.app";
const PASSWORD = "demo1234";

const acmeCard: BattlecardContent = {
  tldr: "Strong self-serve product with real mid-market momentum — they win on time-to-first-dashboard and a genuinely good free tier. They lose on governance: no field-level permissions, and SSO sits behind an Enterprise tier they don't price publicly.",
  theirPositioning:
    "\"Analytics that doesn't need a data team.\" Everything on their site is aimed at speed of setup — templates, one-click warehouse connectors, and a 5-minute onboarding promise.",
  theirIcp:
    "Growth and marketing teams at 20–200 person startups, typically without a dedicated analyst. They target the buyer who has been quoted six figures by an enterprise BI vendor.",
  pricing: {
    model: "Per-seat, published, three tiers plus Enterprise",
    summary:
      "Free up to 3 seats. Pro is $59/seat/month (raised from $49 in the last week). Business is $99/seat. SSO, audit logs and field-level permissions are all Enterprise-only, and Enterprise pricing is not published — expect a quote in the $30k+/yr range for a 40-seat team.",
    observedPrices: ["$0", "$59", "$99"],
  },
  strengths: [
    "Genuinely fast setup — a working dashboard in under 10 minutes is a real claim, not marketing.",
    "Free tier is generous enough that champions arrive already using it, so they enter deals with internal advocacy we have to displace.",
    "Template gallery covers most common SaaS metrics out of the box.",
  ],
  weaknesses: [
    "No field-level permissions at any tier below Enterprise, which stalls them in any security review involving customer PII.",
    "Warehouse sync is scheduled, not streaming — dashboards can lag several hours behind.",
    "No published migration path off their free tier; export is CSV-only.",
  ],
  whyWeWin: [
    {
      claim: "Governance is standard for us, not an upsell.",
      proof:
        "Field-level permissions, SSO and audit logs are on every paid plan. Their equivalent requires an Enterprise contract.",
    },
    {
      claim: "We're accurate in real time, they're accurate on a schedule.",
      proof:
        "Their docs state warehouse syncs run on an interval; ours are streaming. This matters the moment someone reports a number in a standup.",
    },
  ],
  whyWeLose: [
    {
      risk: "A team of three who wants a dashboard this afternoon and has no security requirements.",
      mitigation:
        "Don't fight on setup speed. Reframe to 12 months out: ask what happens when they need to give a customer-facing team scoped access.",
    },
    {
      risk: "A champion who already built something they're proud of on the free tier.",
      mitigation:
        "Never disparage what they built. Offer to replicate it, then show the one thing it can't do.",
    },
  ],
  objections: [
    {
      objection: "Acme is half the price.",
      response:
        "On the sticker, yes. The plan they quote doesn't include SSO or audit logs — those are Enterprise-only. Once you add what your security review will require, we've seen it land within about 10% of us. Want me to map both against your actual seat count?",
    },
    {
      objection: "We can be live on Acme this week.",
      response:
        "You can, and honestly they're good at that. The question I'd ask is what month three looks like — when finance wants numbers that reconcile and support wants scoped access. That's the part that's hard to retrofit.",
    },
    {
      objection: "Our team already uses their free tier and likes it.",
      response:
        "That's a good signal — it means your team will adopt something self-serve. We can rebuild what they've made in a trial so nobody loses work, and you can compare them side by side on your real data.",
    },
  ],
  landmines: [
    {
      question: "Which plan are field-level permissions on, and what does that plan cost?",
      why: "Permissions are Enterprise-only and Enterprise isn't publicly priced, so the honest answer forces them into a quote conversation they were trying to avoid.",
    },
    {
      question: "How current is the data in a dashboard at 9am on a Monday?",
      why: "Their sync is scheduled rather than streaming. Any honest answer introduces a lag figure the buyer then has to justify internally.",
    },
    {
      question: "If we outgrow you, what does getting our modelling out look like?",
      why: "Export is CSV-only with no modelling layer export, which reframes them as a lock-in risk rather than the safe cheap option.",
    },
  ],
  doNotEngage: [
    "Sub-10-person teams with no compliance requirement and no warehouse — they will buy on setup speed and we will lose on price.",
    "Deals where the evaluation criteria were written by an existing Acme champion and can't be reopened.",
  ],
};

const beaconCard: BattlecardContent = {
  tldr: "Enterprise-first, sales-led, and slow — but credible with security teams and entrenched wherever procurement drives the decision. They beat us on certifications and lose on time-to-value.",
  theirPositioning:
    "\"Governed analytics for the regulated enterprise.\" Trust badges above the fold, and every CTA routes to a demo request rather than a signup.",
  theirIcp:
    "Financial services, healthcare and public sector. Buying committee led by security and procurement, not the team using the product.",
  pricing: {
    model: "Annual contract, quote only",
    summary:
      "No public pricing anywhere on the site. Careers listings for enterprise AEs and a published procurement/security portal both point to long, committee-driven cycles.",
    observedPrices: [],
  },
  strengths: [
    "SOC 2 Type II, HIPAA and ISO 27001, prominently evidenced — they clear security review without friction.",
    "Deep audit and lineage features that genuinely matter in regulated environments.",
    "Established procurement relationships in verticals where that is most of the battle.",
  ],
  weaknesses: [
    "No self-serve path at all — evaluating them requires a scheduled demo, which slows any team that wants to try before buying.",
    "Implementation is quoted in weeks, and they staff it with services rather than automating it.",
    "Product surface is dated; their own changelog shows a slow release cadence.",
  ],
  whyWeWin: [
    {
      claim: "The team can evaluate us today without booking anything.",
      proof: "Their site has no signup — every path is a demo request form.",
    },
    {
      claim: "Weeks of implementation versus an afternoon.",
      proof:
        "Their materials quote a multi-week onboarding staffed by their services team; ours is self-serve.",
    },
  ],
  whyWeLose: [
    {
      risk: "A hard procurement requirement for a certification we don't yet hold.",
      mitigation:
        "Find out which certification and whether it's a real gate or a preference. If it's a gate, qualify out early rather than burning a quarter.",
    },
  ],
  objections: [
    {
      objection: "Beacon is the safe, enterprise-grade choice.",
      response:
        "They're genuinely strong on certifications and we'd say so. The trade-off is that safety costs you a quarter of implementation before anyone sees a dashboard. Worth asking your team what the cost of waiting three months actually is.",
    },
  ],
  landmines: [
    {
      question: "Can our analyst try it this week without a call?",
      why: "They have no self-serve path, so the honest answer is no — which reframes the evaluation itself as a cost.",
    },
    {
      question: "What's your typical time from signature to first production dashboard?",
      why: "Their own materials quote weeks of services-led implementation.",
    },
  ],
  doNotEngage: [
    "Deals where a certification we don't hold is a written, non-negotiable procurement gate.",
  ],
};

async function main() {
  await ready();

  const [existing] = await db.select().from(users).where(eq(users.email, EMAIL)).limit(1);
  if (existing) {
    // Idempotent: wipe the demo org's data and rebuild it.
    const old = await db
      .select({ id: competitors.id })
      .from(competitors)
      .where(eq(competitors.orgId, existing.orgId));
    for (const c of old) {
      await db.delete(sources).where(eq(sources.competitorId, c.id));
      await db.delete(changes).where(eq(changes.competitorId, c.id));
      await db.delete(battlecards).where(eq(battlecards.competitorId, c.id));
      await db.delete(battlecardVersions).where(eq(battlecardVersions.competitorId, c.id));
    }
    await db.delete(competitors).where(eq(competitors.orgId, existing.orgId));
    await db.delete(users).where(eq(users.id, existing.id));
    await db.delete(orgs).where(eq(orgs.id, existing.orgId));
  }

  const orgId = id("org");
  await db.insert(orgs).values({
    id: orgId,
    name: "Northwind",
    productName: "Northwind Analytics",
    productDomain: "northwind.example",
    positioning:
      "We're the analytics tool non-technical teams can genuinely self-serve. We win on time-to-first-dashboard and on governance — field-level permissions and SSO are on every paid plan, never gated to Enterprise.",
    icp: "RevOps and data leads at 50–500 person B2B SaaS companies",
    plan: "team",
    subscriptionStatus: "trialing",
    trialEndsAt: Date.now() + 11 * 24 * 60 * 60 * 1000,
    onboardedAt: Date.now(),
    createdAt: Date.now(),
  });

  await db.insert(users).values({
    id: id("usr"),
    email: EMAIL,
    passwordHash: await hashPassword(PASSWORD),
    name: "Demo User",
    orgId,
    role: "owner",
    createdAt: Date.now(),
  });

  const hour = 60 * 60 * 1000;

  await seedCompetitor({
    orgId,
    name: "Acme Analytics",
    domain: "acme.example",
    card: acmeCard,
    version: 7,
    lastCheckedAt: Date.now() - 4 * hour,
    pages: [
      ["pricing", "/pricing"],
      ["homepage", "/"],
      ["features", "/product"],
      ["changelog", "/changelog"],
      ["careers", "/careers"],
    ],
    feed: [
      {
        kind: "pricing",
        significance: 92,
        headline: "Pro tier moved $49 → $59 per seat",
        detail: "The Pro plan price changed from $49 to $59 per seat per month. Annual discount unchanged at 20%.",
        soWhat:
          "Your price objection just got weaker for them. Any deal quoted against their old pricing in the last 30 days is worth revisiting this week — and it's now fair to point out they raised prices mid-evaluation.",
        ago: 4 * hour,
      },
      {
        kind: "features",
        significance: 78,
        headline: "SSO moved from Business to Enterprise tier",
        detail: "The Business plan feature list no longer includes SAML SSO; it now appears only under Enterprise.",
        soWhat:
          "This is a gift. Any prospect with a security review now has to have a quote conversation with them. Lead with the permissions landmine on every call this quarter.",
        ago: 30 * hour,
      },
      {
        kind: "careers",
        significance: 61,
        headline: "Three enterprise AE roles opened in New York",
        detail: "Careers page added three Enterprise Account Executive listings, all NYC-based, plus a Sales Engineer role.",
        soWhat:
          "They're moving upmarket. Expect them to show up in larger deals within two quarters, and expect their self-serve motion to get less attention — which widens our opening in the low end.",
        ago: 3 * 24 * hour,
      },
      {
        kind: "changelog",
        significance: 44,
        headline: "Shipped a Snowflake connector",
        detail: "Changelog entry announcing native Snowflake support in public beta.",
        soWhat:
          "Closes a gap we've used in discovery. Stop leading with warehouse coverage against them; move to sync latency, which is still scheduled rather than streaming.",
        ago: 6 * 24 * hour,
      },
    ],
  });

  await seedCompetitor({
    orgId,
    name: "Beacon Data",
    domain: "beacon.example",
    card: beaconCard,
    version: 3,
    lastCheckedAt: Date.now() - 9 * hour,
    pages: [
      ["homepage", "/"],
      ["features", "/platform"],
      ["careers", "/careers"],
    ],
    feed: [
      {
        kind: "homepage",
        significance: 69,
        headline: "Homepage rewritten around AI agents",
        detail:
          "Hero copy changed from \"Governed analytics for the regulated enterprise\" to lead with autonomous analysis agents.",
        soWhat:
          "They're repositioning toward AI to look modern. Their proof points haven't caught up — asking what the agent actually does unassisted exposes the gap between the new copy and the product.",
        ago: 9 * hour,
      },
      {
        kind: "careers",
        significance: 52,
        headline: "First self-serve growth role posted",
        detail: "A Growth Product Manager listing referencing 'product-led onboarding'.",
        soWhat:
          "Early signal they intend to build a self-serve motion. It's a hiring post, not a product — we likely have three or four quarters before this is real.",
        ago: 5 * 24 * hour,
      },
    ],
  });

  console.log(`\n  Seeded.\n\n  Sign in at /login\n    email:    ${EMAIL}\n    password: ${PASSWORD}\n`);
}

interface SeedInput {
  orgId: string;
  name: string;
  domain: string;
  card: BattlecardContent;
  version: number;
  lastCheckedAt: number;
  pages: [string, string][];
  feed: {
    kind: string;
    significance: number;
    headline: string;
    detail: string;
    soWhat: string;
    ago: number;
  }[];
}

async function seedCompetitor(input: SeedInput) {
  const competitorId = id("cmp");

  await db.insert(competitors).values({
    id: competitorId,
    orgId: input.orgId,
    name: input.name,
    domain: input.domain,
    shareToken: id("share", 24).split("_")[1],
    shareEnabled: true,
    status: "ready",
    lastCheckedAt: input.lastCheckedAt,
    createdAt: Date.now() - 40 * 24 * 60 * 60 * 1000,
  });

  await db.insert(sources).values(
    input.pages.map(([kind, path]) => ({
      id: id("src"),
      competitorId,
      url: `https://${input.domain}${path}`,
      kind: kind as "pricing" | "homepage" | "features" | "changelog" | "careers",
      enabled: true,
      lastStatus: 200,
      lastFetchedAt: input.lastCheckedAt,
      createdAt: Date.now(),
    })),
  );

  const content = JSON.stringify(input.card);
  await db.insert(battlecards).values({
    id: id("bc"),
    competitorId,
    version: input.version,
    content,
    generatedAt: input.lastCheckedAt,
  });

  const summaries = ["Initial battlecard", "pricing updated, objections 2 → 3", "summary rewritten"];
  await db.insert(battlecardVersions).values(
    Array.from({ length: Math.min(3, input.version) }, (_, i) => {
      const v = input.version - i;
      return {
        id: id("bcv"),
        competitorId,
        version: v,
        content,
        changeSummary: v === 1 ? "Initial battlecard" : summaries[i % summaries.length],
        createdAt: input.lastCheckedAt - i * 6 * 24 * 60 * 60 * 1000,
      };
    }),
  );

  const [firstSource] = await db
    .select({ id: sources.id })
    .from(sources)
    .where(eq(sources.competitorId, competitorId))
    .limit(1);

  await db.insert(changes).values(
    input.feed.map((f) => ({
      id: id("chg"),
      competitorId,
      sourceId: firstSource.id,
      kind: f.kind,
      significance: f.significance,
      headline: f.headline,
      detail: f.detail,
      soWhat: f.soWhat,
      detectedAt: Date.now() - f.ago,
    })),
  );
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
