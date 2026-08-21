import { hashPassword, verifyPassword } from "../src/lib/auth";
import { extractText, extractFacts, fetchPage, discoverSources, normalizeDomain, isValidDomain } from "../src/lib/crawl";
import { diffText, scoreSignificance, denoise, NOISE_FLOOR } from "../src/lib/diff";

let fail = 0;
const check = (name: string, cond: boolean, extra = "") => {
  console.log(`${cond ? "PASS" : "FAIL"}  ${name}${extra ? "  " + extra : ""}`);
  if (!cond) fail++;
};

(async () => {
  // --- password hashing ---
  const h = await hashPassword("demo1234");
  check("correct password verifies", await verifyPassword("demo1234", h));
  check("wrong password rejected", !(await verifyPassword("demo12345", h)));
  check("malformed hash rejected", !(await verifyPassword("x", "garbage")));
  check("hashes are salted (differ)", h !== (await hashPassword("demo1234")));

  // --- domain normalisation ---
  check("normalizes url to domain", normalizeDomain("HTTPS://WWW.Acme.com/pricing?x=1") === "acme.com",
    normalizeDomain("HTTPS://WWW.Acme.com/pricing?x=1"));
  check("rejects junk domain", !isValidDomain("not a domain"));
  check("accepts real domain", isValidDomain("acme.co.uk"));

  // --- extraction ---
  const html = `<html><head><title>Acme — Analytics</title></head><body>
    <nav>Home Pricing Login</nav><script>var x=1</script>
    <h1>Pricing that scales</h1>
    <div>Pro plan $59/mo per seat</div><div>Business $99</div>
    <footer>© 2026 Acme</footer></body></html>`;
  const text = extractText(html);
  check("strips scripts", !text.includes("var x"));
  check("strips nav chrome", !text.includes("Home Pricing Login"));
  check("keeps body copy", text.includes("Pricing that scales"));
  const facts = extractFacts(html, text);
  check("extracts prices exactly", facts.prices.includes("$59/mo") && facts.prices.includes("$99"),
    JSON.stringify(facts.prices));
  check("extracts plan names", facts.planNames.includes("Pro") && facts.planNames.includes("Business"));
  check("extracts title", facts.title === "Acme — Analytics", String(facts.title));

  // --- noise suppression: the core differentiator ---
  const before = "Pro plan is $49 per seat\nTrusted by 1,200 companies\nWe use cookies to improve your experience";
  const after  = "Pro plan is $59 per seat\nTrusted by 1,431 companies\nWe use cookies to improve your experience";
  const d = diffText(before, after);
  const kept = denoise(d.added);
  check("cookie banner suppressed", !kept.some(l => l.toLowerCase().includes("cookie")), JSON.stringify(kept));
  check("vanity counter suppressed", !kept.some(l => l.includes("1,431")), JSON.stringify(kept));
  for (const v of ["Trusted by 1,431 companies", "Join 10k+ teams", "Over 5,000 developers build on us"]) {
    check(`vanity variant suppressed: "${v}"`, denoise([v]).length === 0);
  }
  check("price line with digits survives denoise", denoise(["Business plan is $99 per user"]).length === 1);
  check("real price change survives", kept.some(l => l.includes("$59")), JSON.stringify(kept));

  const priceScore = scoreSignificance({
    kind: "pricing", diff: d,
    beforeFacts: { prices: ["$49"], planNames: ["Pro"] },
    afterFacts:  { prices: ["$59"], planNames: ["Pro"] },
  });
  check("price move scores above noise floor", priceScore >= NOISE_FLOOR, `score=${priceScore}`);

  // cosmetic-only change on a low-signal page must NOT clear the floor
  const cosmetic = diffText("Read our latest blog post\n5 min read", "Read our newest blog post\n6 min read");
  const cosmeticScore = scoreSignificance({ kind: "blog", diff: cosmetic });
  check("cosmetic blog edit stays below floor", cosmeticScore < NOISE_FLOOR, `score=${cosmeticScore}`);

  // identical content => zero
  const same = diffText(before, before);
  check("no change scores zero", scoreSignificance({ kind: "pricing", diff: same }) === 0);

  // --- failure paths (always run) ---
  const bad = await fetchPage("https://this-domain-should-not-exist-xyzzy-9182.com/");
  check("unreachable domain fails gracefully", !bad.html && !!bad.error, bad.error);

  const found = await discoverSources("stripe.com");
  check("discovery always yields a homepage", found.some(f => f.kind === "homepage"));

  // --- live network (skipped where egress is restricted) ---
  const page = await fetchPage("https://example.com/");
  if (page.status === 200 && page.html) {
    check("live fetch works", true);
    check("live extraction produces text", extractText(page.html).length > 20);
    check("discovers multiple real pages", found.length >= 2,
      found.map(f => `${f.kind}:${f.url}`).join(" "));
  } else {
    console.log(`SKIP  live-network checks (no outbound HTTPS here: ${page.error ?? page.status})`);
  }

  console.log(fail === 0 ? "\nAll checks passed." : `\n${fail} check(s) FAILED.`);
  process.exit(fail === 0 ? 0 : 1);
})();
