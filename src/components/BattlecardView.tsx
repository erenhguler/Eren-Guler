import type { BattlecardContent } from "@/lib/battlecard";

/**
 * Rendered identically in the app and on the public share link, so a rep and an
 * admin never see two different versions of the same card.
 */
export default function BattlecardView({ card }: { card: BattlecardContent }) {
  return (
    <div className="space-y-5">
      <Section title="When they come up">
        <p className="leading-relaxed">{card.tldr}</p>
      </Section>

      <div className="grid md:grid-cols-2 gap-5">
        <Section title="How they position themselves">
          <p className="text-sm text-[var(--color-muted)] leading-relaxed">
            {card.theirPositioning}
          </p>
        </Section>
        <Section title="Who they sell to">
          <p className="text-sm text-[var(--color-muted)] leading-relaxed">{card.theirIcp}</p>
        </Section>
      </div>

      <Section title="Their pricing">
        <div className="flex flex-wrap items-center gap-2 mb-3">
          <span className="pill">{card.pricing.model}</span>
          {card.pricing.observedPrices.slice(0, 10).map((p) => (
            <span key={p} className="pill font-mono border-[var(--color-line-2)] text-[var(--color-fg)]">
              {p}
            </span>
          ))}
        </div>
        <p className="text-sm text-[var(--color-muted)] leading-relaxed">{card.pricing.summary}</p>
      </Section>

      {card.objections.length > 0 && (
        <Section title="Objection handling" subtitle="Say these more or less verbatim.">
          <div className="space-y-4">
            {card.objections.map((o, i) => (
              <div key={i} className="hairline pt-4 first:border-0 first:pt-0">
                <p className="font-medium mb-1.5 text-[var(--color-accent-2)]">
                  &ldquo;{o.objection}&rdquo;
                </p>
                <p className="text-sm leading-relaxed">{o.response}</p>
              </div>
            ))}
          </div>
        </Section>
      )}

      {card.landmines.length > 0 && (
        <Section
          title="Landmines to plant"
          subtitle="Fair questions they struggle to answer well."
        >
          <div className="space-y-4">
            {card.landmines.map((l, i) => (
              <div key={i} className="hairline pt-4 first:border-0 first:pt-0">
                <p className="font-medium mb-1.5">&ldquo;{l.question}&rdquo;</p>
                <p className="text-sm text-[var(--color-muted)] leading-relaxed">{l.why}</p>
              </div>
            ))}
          </div>
        </Section>
      )}

      <div className="grid md:grid-cols-2 gap-5">
        <Section title="Why we win" tone="good">
          <ul className="space-y-3">
            {card.whyWeWin.map((w, i) => (
              <li key={i}>
                <p className="text-sm font-medium mb-0.5">{w.claim}</p>
                <p className="text-xs text-[var(--color-muted)] leading-relaxed">{w.proof}</p>
              </li>
            ))}
            {card.whyWeWin.length === 0 && <Pending />}
          </ul>
        </Section>
        <Section title="Why we lose" tone="bad">
          <ul className="space-y-3">
            {card.whyWeLose.map((w, i) => (
              <li key={i}>
                <p className="text-sm font-medium mb-0.5">{w.risk}</p>
                <p className="text-xs text-[var(--color-muted)] leading-relaxed">{w.mitigation}</p>
              </li>
            ))}
            {card.whyWeLose.length === 0 && <Pending />}
          </ul>
        </Section>
      </div>

      <div className="grid md:grid-cols-2 gap-5">
        <Section title="Their strengths" subtitle="Know these before a prospect raises them.">
          <List items={card.strengths} />
        </Section>
        <Section title="Their weaknesses">
          <List items={card.weaknesses} />
        </Section>
      </div>

      {card.doNotEngage.length > 0 && (
        <Section title="Walk away when" subtitle="Deals we should not spend cycles on.">
          <List items={card.doNotEngage} />
        </Section>
      )}
    </div>
  );
}

function Section({
  title,
  subtitle,
  tone,
  children,
}: {
  title: string;
  subtitle?: string;
  tone?: "good" | "bad";
  children: React.ReactNode;
}) {
  const accent =
    tone === "good"
      ? "text-[var(--color-good)]"
      : tone === "bad"
        ? "text-[var(--color-bad)]"
        : "text-[var(--color-muted)]";
  return (
    <section className="card p-5">
      <h3 className={`text-xs font-semibold uppercase tracking-wide mb-1 ${accent}`}>{title}</h3>
      {subtitle && <p className="text-xs text-[var(--color-muted)] mb-3">{subtitle}</p>}
      <div className={subtitle ? "" : "mt-3"}>{children}</div>
    </section>
  );
}

function List({ items }: { items: string[] }) {
  if (items.length === 0) return <Pending />;
  return (
    <ul className="space-y-2">
      {items.map((s, i) => (
        <li key={i} className="text-sm text-[var(--color-muted)] leading-relaxed flex gap-2.5">
          <span className="text-[var(--color-line-2)] mt-0.5 shrink-0">—</span>
          <span>{s}</span>
        </li>
      ))}
    </ul>
  );
}

const Pending = () => (
  <p className="text-sm text-[var(--color-muted)] italic">Not yet established.</p>
);
