# Riposte

**Sales battlecards that keep themselves current.**

Riposte watches your competitors' pricing, packaging and positioning, throws away
the noise, and rewrites your battlecards itself — objection handling, landmine
questions, proof points and all.

---

## Why this exists

There are two kinds of competitive intelligence tool, and neither serves a small
sales team:

| | Price | What you get |
|---|---|---|
| Change-detection tools (Visualping, SnitchFeed, PricePulse…) | ~$49/mo | A firehose of diffs. Someone still has to read 200 alerts and work out what any of it means for a live deal. |
| Klue / Crayon | $16k–$100k/yr, quote only | Real battlecards — but they assume you employ a competitive analyst to curate them, and you can't buy one without a sales cycle. |
| **Riposte** | **from $99/mo, self-serve** | The analyst is the automated part. |

The wedge is simple: the reason a battlecard product costs $16k is the human
curating it, and that curation is now automatable. Everything else in the
product follows from that.

The ROI framing that makes a non-commodity price defensible: teams with actively
maintained battlecards see a **15–20% competitive win-rate improvement**. One
extra closed deal pays for years of subscription.

---

## Quick start

```bash
npm install
npm run seed     # creates a demo account with two fully-written battlecards
npm run dev
```

Then sign in at <http://localhost:3000/login>:

```
email:    demo@riposte.app
password: demo1234
```

**No API keys, no database setup, no config.** SQLite is created on first run and
the schema is applied automatically. Add keys later to switch on the analyst and
billing (see `.env.example`).

```bash
npm run verify   # 25 checks over auth, extraction, noise suppression and failure paths
npm run build    # production build
```

---

## How it works

```
domain → discover pages → crawl → normalise → hash
                                                │
                          unchanged? ───────────┴─→ stop (costs nothing)
                                    │
                              line diff
                                    │
                          significance score ──→ below floor? drop, silently
                                    │
                             analyst model
                                    │
                    ┌───────────────┴───────────────┐
              change log entry            battlecard regenerated (v+1)
```

**1. Discovery** — give it a domain, it probes for the handful of pages that
carry competitive signal (pricing, homepage, features, changelog, careers) and
keeps only the ones that resolve. No selector configuration.

**2. Normalisation** — scripts, nav chrome, cookie banners, build hashes and
timestamps are stripped before anything is compared, so a redeploy never looks
like a change.

**3. The noise floor** — this is the product. Every change is scored 0–100 from
page type, whether extracted prices or plan names actually moved, and
high-signal terms (SSO, SOC 2, deprecation, funding). Anything under 35 is
dropped and never shown. A rotating testimonial or a vanity counter ticking from
1,200 to 1,431 customers never reaches you; `$49 → $59` always does.

**4. Analysis** — surviving diffs go to Claude with your own positioning as the
frame. Output is a structured battlecard, validated against a Zod schema at the
API layer so a malformed response is retried rather than stored.

**5. Distribution** — every competitor gets a share link that always renders the
current version. Reps bookmark a URL instead of hunting for a stale PDF.

### On accuracy

Prices are extracted with regex, never paraphrased by the model — the
highest-stakes field on a card has to be reproducible. The analyst is instructed
to mark unsupported claims unknown rather than guess, to be honest about
competitor strengths (a card that pretends the competitor is bad gets a rep
ambushed), and to keep landmine questions damaging but fair.

---

## Architecture

| Concern | Choice | Why |
|---|---|---|
| Framework | Next.js 16, App Router, RSC | Server actions keep mutations and their authorisation in one place |
| Database | SQLite via libSQL + Drizzle | Zero-config locally; the same driver points at Turso in production with one env var |
| Auth | scrypt + DB-backed sessions | No third-party dependency on the signup path — the most conversion-critical flow in the product |
| Billing | Stripe Checkout + Customer Portal | Portal means plan changes, card updates and cancellation need no code |
| Analyst | Claude (`claude-opus-5`) with structured outputs | Schema validation at the tool layer, not hopeful JSON parsing |
| Scheduling | Vercel Cron → `/api/cron/refresh` | Refresh cadence is a real, server-enforced plan differentiator |

### Things worth knowing

- **Entitlement is derived in one place.** `entitlement(org)` in `src/lib/billing.ts`
  is the single source of truth for "may this org do things", read on every gated
  path. Plan limits are enforced on the write path in server actions, never in the UI.
- **Stripe is the source of truth for subscription state.** Only the signature-verified
  webhook writes it. `checkout.session.completed` re-reads the subscription rather
  than trusting the session.
- **`past_due` deliberately keeps access.** Dunning wins back more revenue than a
  hard lock, so a failed payment shows a banner instead of a wall.
- **Share tokens are `noindex, nofollow`** and rotatable — they carry a company's
  sales strategy.
- **Login is constant-ish time** and returns one message for both unknown-email and
  wrong-password, so the form can't be used to enumerate accounts.
- **Unchanged pages cost nothing** beyond the fetch: content is hashed and compared
  before any storage or analysis happens.

---

## Deploying

1. Create a Turso database; set `DATABASE_URL` and `DATABASE_AUTH_TOKEN`.
2. Set `ANTHROPIC_API_KEY`.
3. In Stripe, create three recurring monthly prices ($99 / $299 / $799) and set
   `STRIPE_PRICE_STARTER`, `STRIPE_PRICE_TEAM`, `STRIPE_PRICE_SCALE`.
4. Add a webhook to `/api/stripe/webhook` for `checkout.session.completed`,
   `customer.subscription.*` and `invoice.payment_failed`; set `STRIPE_WEBHOOK_SECRET`.
5. Set `CRON_SECRET` and `NEXT_PUBLIC_APP_URL`.
6. Deploy. `vercel.json` already schedules the 6-hourly crawl.

The schema applies itself on first boot, so there is no migration step.

---

## Layout

```
src/lib/
  crawl.ts       fetching, HTML→text, price/plan extraction, page discovery
  diff.ts        line diffing, noise suppression, significance scoring
  analyst.ts     Claude integration + deterministic fallback
  pipeline.ts    orchestration: crawl → diff → analyse → regenerate
  battlecard.ts  the card schema — the product's data model
  billing.ts     Stripe client, entitlements, webhook state sync
  auth.ts        scrypt hashing, sessions, signup/login
  actions.ts     server actions (all mutations + their authorisation)
src/app/
  page.tsx       marketing landing
  app/           the authenticated product
  b/[token]/     public rep-facing battlecard
  api/           Stripe checkout/portal/webhook, cron
scripts/
  seed.ts        demo account
  verify.ts      behavioural checks
```
