import Link from "next/link";
import { PAID_PLANS, TRIAL_DAYS, formatPrice } from "@/lib/plans";

export default function Landing() {
  return (
    <main className="min-h-screen">
      <Nav />
      <Hero />
      <Problem />
      <How />
      <Sample />
      <Pricing />
      <FAQ />
      <Footer />
    </main>
  );
}

function Nav() {
  return (
    <nav className="sticky top-0 z-50 backdrop-blur-md bg-[#0b0f14]/85 border-b border-[var(--color-line)]">
      <div className="mx-auto max-w-6xl px-5 h-16 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2.5">
          <Mark />
          <span className="font-semibold tracking-tight text-[1.05rem]">Riposte</span>
        </Link>
        <div className="flex items-center gap-2">
          <a href="#pricing" className="hidden sm:block text-sm text-[var(--color-muted)] hover:text-white px-3 py-2">
            Pricing
          </a>
          <Link href="/login" className="text-sm text-[var(--color-muted)] hover:text-white px-3 py-2">
            Sign in
          </Link>
          <Link href="/signup" className="btn btn-primary">
            Start free
          </Link>
        </div>
      </div>
    </nav>
  );
}

export function Mark() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path d="M4 20L20 4" stroke="var(--color-accent)" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M14 4h6v6" stroke="var(--color-accent)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M4 10V4h6" stroke="var(--color-line-2)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function Hero() {
  return (
    <section className="mx-auto max-w-6xl px-5 pt-20 pb-16 sm:pt-28 sm:pb-24">
      <div className="max-w-3xl fade-up">
        <span className="pill mb-6">Competitive intelligence, self-serve</span>
        <h1 className="h-display text-[2.6rem] sm:text-6xl mb-6">
          Your battlecards go stale
          <br />
          <span className="text-[var(--color-accent)]">the day after you write them.</span>
        </h1>
        <p className="text-lg sm:text-xl text-[var(--color-muted)] leading-relaxed mb-8 max-w-2xl">
          Riposte watches your competitors&rsquo; pricing, packaging and positioning, then rewrites
          your sales battlecards itself &mdash; objection handling, landmine questions and proof
          points included. No analyst. No sales call to get started.
        </p>
        <div className="flex flex-wrap items-center gap-3 mb-5">
          <Link href="/signup" className="btn btn-primary text-base px-5 py-3">
            Start your {TRIAL_DAYS}-day trial →
          </Link>
          <a href="#sample" className="btn btn-ghost text-base px-5 py-3">
            See a real battlecard
          </a>
        </div>
        <p className="text-sm text-[var(--color-muted)]">
          No credit card for the trial · Your first battlecard in about 60 seconds
        </p>
      </div>
    </section>
  );
}

function Problem() {
  const cols = [
    {
      label: "Change-detection tools",
      price: "~$49/mo",
      body: "Send you a firehose of diffs. Someone still has to read 200 alerts and work out what any of it means for a live deal. Most teams stop opening the emails by week three.",
      tone: "muted",
    },
    {
      label: "Klue / Crayon",
      price: "$16k–$100k/yr",
      body: "Genuinely produce battlecards — but they assume you employ a competitive analyst to curate them, and you can't buy one without going through a sales cycle first.",
      tone: "muted",
    },
    {
      label: "Riposte",
      price: "from $99/mo",
      body: "The analyst is the automated part. We watch the pages that carry signal, throw away the noise, and rewrite the card itself. Sign up and it runs.",
      tone: "accent",
    },
  ];
  return (
    <section className="mx-auto max-w-6xl px-5 py-16 sm:py-20">
      <h2 className="h-display text-3xl sm:text-4xl mb-3">
        There are two kinds of competitive tool. Neither works for a small team.
      </h2>
      <p className="text-[var(--color-muted)] mb-10 max-w-2xl">
        One gives you raw data and no judgement. The other gives you judgement, but only if you can
        afford to staff it.
      </p>
      <div className="grid md:grid-cols-3 gap-4">
        {cols.map((c) => (
          <div
            key={c.label}
            className={`card p-6 ${c.tone === "accent" ? "border-[var(--color-accent)]/40" : ""}`}
          >
            <div className="flex items-baseline justify-between mb-3">
              <span
                className={`font-semibold ${c.tone === "accent" ? "text-[var(--color-accent)]" : ""}`}
              >
                {c.label}
              </span>
              <span className="text-xs text-[var(--color-muted)] font-mono">{c.price}</span>
            </div>
            <p className="text-sm text-[var(--color-muted)] leading-relaxed">{c.body}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

function How() {
  const steps = [
    {
      n: "01",
      t: "Name your competitors",
      d: "Type a domain. We find their pricing, homepage, feature, changelog and careers pages automatically — no configuring selectors, no picking elements off a screenshot.",
    },
    {
      n: "02",
      t: "We separate signal from noise",
      d: "Every page is re-read on a schedule and scored. A rotating testimonial or a reworded CTA never reaches you. A price moving from $49 to $59 always does.",
    },
    {
      n: "03",
      t: "The battlecard rewrites itself",
      d: "Material moves trigger a fresh card: updated positioning, new objection responses, revised landmine questions, and a plain-English note on what changed and why it matters.",
    },
    {
      n: "04",
      t: "Reps open a link, not a PDF",
      d: "Every competitor gets a shareable battlecard URL that's always current. Drop it in your CRM or Slack once and it never needs re-sending.",
    },
  ];
  return (
    <section className="border-y border-[var(--color-line)] bg-[#0d131b]">
      <div className="mx-auto max-w-6xl px-5 py-16 sm:py-20">
        <h2 className="h-display text-3xl sm:text-4xl mb-10">How it works</h2>
        <div className="grid sm:grid-cols-2 gap-x-10 gap-y-8">
          {steps.map((s) => (
            <div key={s.n} className="flex gap-4">
              <span className="font-mono text-sm text-[var(--color-accent)] pt-1">{s.n}</span>
              <div>
                <h3 className="font-semibold mb-1.5">{s.t}</h3>
                <p className="text-sm text-[var(--color-muted)] leading-relaxed">{s.d}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function Sample() {
  return (
    <section id="sample" className="mx-auto max-w-6xl px-5 py-16 sm:py-20">
      <h2 className="h-display text-3xl sm:text-4xl mb-3">What a rep actually sees</h2>
      <p className="text-[var(--color-muted)] mb-8 max-w-2xl">
        Written to be read out loud, 30 seconds before the call.
      </p>
      <div className="card p-6 sm:p-8">
        <div className="flex items-center gap-3 mb-6 pb-5 border-b border-[var(--color-line)]">
          <div className="w-9 h-9 rounded-lg bg-[var(--color-accent)]/15 grid place-items-center font-bold text-[var(--color-accent)] text-sm">
            A
          </div>
          <div>
            <div className="font-semibold">Acme Analytics</div>
            <div className="text-xs text-[var(--color-muted)] font-mono">
              acme.example · updated 4 hours ago · v7
            </div>
          </div>
        </div>

        <Block label="When they come up">
          Strong self-serve product with real momentum in mid-market. They win on time-to-first-dashboard.
          They lose on governance — no field-level permissions, and SSO is gated to a plan that costs
          3× what they quote publicly.
        </Block>

        <div className="grid sm:grid-cols-2 gap-5 mt-5">
          <Block label="Objection: “Acme is half the price.”">
            &ldquo;On the sticker, yes. The plan they quote doesn&rsquo;t include SSO or audit logs
            &mdash; those sit on their Enterprise tier. Once you add the seats your security review
            will require, we&rsquo;ve seen it land within 10% of us. Want me to map both against your
            actual seat count?&rdquo;
          </Block>
          <Block label="Landmine to plant">
            &ldquo;Worth asking them which plan field-level permissions are on, and what the migration
            path looks like if you outgrow it.&rdquo; &mdash; exposes a gap they can&rsquo;t close
            inside the evaluation window.
          </Block>
        </div>

        <div className="mt-5 rounded-lg border border-[var(--color-accent-2)]/25 bg-[var(--color-accent-2)]/[0.06] p-4">
          <div className="text-xs font-semibold text-[var(--color-accent-2)] uppercase tracking-wide mb-1.5">
            Detected 4 hours ago
          </div>
          <p className="text-sm mb-1.5 font-medium">Pro tier moved $49 → $59 per seat</p>
          <p className="text-sm text-[var(--color-muted)] leading-relaxed">
            <span className="text-[var(--color-fg)] font-medium">So what:</span> your price objection
            just got weaker for them. Any deal quoted against their old pricing in the last 30 days is
            worth revisiting this week.
          </p>
        </div>
      </div>
    </section>
  );
}

function Block({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="text-xs font-semibold uppercase tracking-wide text-[var(--color-muted)] mb-2">
        {label}
      </div>
      <p className="text-sm leading-relaxed">{children}</p>
    </div>
  );
}

function Pricing() {
  return (
    <section id="pricing" className="border-y border-[var(--color-line)] bg-[#0d131b]">
      <div className="mx-auto max-w-6xl px-5 py-16 sm:py-20">
        <h2 className="h-display text-3xl sm:text-4xl mb-3">Pricing</h2>
        <p className="text-[var(--color-muted)] mb-10">
          Published, because you shouldn&rsquo;t need a call to find out what software costs.
        </p>
        <div className="grid md:grid-cols-3 gap-4 items-start">
          {PAID_PLANS.map((p) => {
            const featured = p.id === "team";
            return (
              <div
                key={p.id}
                className={`card p-6 relative ${featured ? "border-[var(--color-accent)]/50 md:-mt-3 md:pb-8" : ""}`}
              >
                {featured && (
                  <span className="absolute -top-2.5 left-6 pill bg-[var(--color-accent)] text-[#1a0a05] border-[var(--color-accent)]">
                    Most popular
                  </span>
                )}
                <div className="font-semibold text-lg mb-1">{p.name}</div>
                <div className="text-xs text-[var(--color-muted)] mb-4">{p.tagline}</div>
                <div className="flex items-baseline gap-1 mb-5">
                  <span className="h-display text-4xl">{formatPrice(p.price)}</span>
                  <span className="text-sm text-[var(--color-muted)]">/mo</span>
                </div>
                <Link
                  href="/signup"
                  className={`btn w-full mb-5 ${featured ? "btn-primary" : "btn-ghost"}`}
                >
                  Start free trial
                </Link>
                <ul className="space-y-2">
                  {p.features.map((f) => (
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
        <p className="text-sm text-[var(--color-muted)] mt-8">
          Every plan starts with a {TRIAL_DAYS}-day trial. No card required to start, cancel from your
          own billing portal at any time.
        </p>
      </div>
    </section>
  );
}

function FAQ() {
  const qs = [
    {
      q: "How is this different from a website change monitor?",
      a: "A change monitor tells you a page changed. Riposte tells you what to say on the call because of it. Most detected changes never reach you at all — they're scored and dropped — and the ones that survive get folded into the battlecard itself rather than sent as another alert.",
    },
    {
      q: "Do you make things up about competitors?",
      a: "No. Every claim on a card is grounded in copy published on the competitor's own site, prices are extracted literally rather than paraphrased, and anything unsupported is marked unknown instead of guessed. Landmine questions are written to be damaging but fair — the fastest way to lose a deal is to be caught overstating.",
    },
    {
      q: "What if a competitor changes nothing for a month?",
      a: "Then you get nothing, which is the point. A quiet month should produce a quiet inbox — that's how you can trust the alerts that do arrive.",
    },
    {
      q: "Can our reps see the cards without a seat?",
      a: "Yes. Every competitor has a shareable link that always shows the current version. Paste it into your CRM or a Slack channel once; it stays current on its own.",
    },
  ];
  return (
    <section className="mx-auto max-w-3xl px-5 py-16 sm:py-20">
      <h2 className="h-display text-3xl sm:text-4xl mb-8">Questions</h2>
      <div className="space-y-6">
        {qs.map((f) => (
          <div key={f.q}>
            <h3 className="font-semibold mb-2">{f.q}</h3>
            <p className="text-sm text-[var(--color-muted)] leading-relaxed">{f.a}</p>
          </div>
        ))}
      </div>
      <div className="card p-7 mt-12 text-center">
        <h3 className="h-display text-2xl mb-2">Find out what your competitors changed this week.</h3>
        <p className="text-sm text-[var(--color-muted)] mb-5">
          {TRIAL_DAYS} days free. First battlecard in about a minute.
        </p>
        <Link href="/signup" className="btn btn-primary px-5 py-3">
          Start free →
        </Link>
      </div>
    </section>
  );
}

function Footer() {
  return (
    <footer className="border-t border-[var(--color-line)]">
      <div className="mx-auto max-w-6xl px-5 py-8 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2 text-sm text-[var(--color-muted)]">
          <Mark />
          <span>Riposte</span>
        </div>
        <div className="flex gap-5 text-sm text-[var(--color-muted)]">
          <a href="#pricing" className="hover:text-white">Pricing</a>
          <Link href="/login" className="hover:text-white">Sign in</Link>
          <Link href="/signup" className="hover:text-white">Start free</Link>
        </div>
      </div>
    </footer>
  );
}
