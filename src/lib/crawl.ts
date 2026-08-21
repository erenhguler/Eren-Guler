import { createHash } from "node:crypto";

export interface FetchedPage {
  url: string;
  status: number;
  html?: string;
  error?: string;
}

const UA =
  "Mozilla/5.0 (compatible; RiposteBot/1.0; +https://riposte.app/bot) AppleWebKit/537.36";
const TIMEOUT_MS = 15_000;
const MAX_BYTES = 2_000_000;

export async function fetchPage(url: string): Promise<FetchedPage> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      headers: { "user-agent": UA, accept: "text/html,application/xhtml+xml" },
      redirect: "follow",
      signal: controller.signal,
    });
    if (!res.ok) return { url, status: res.status, error: `HTTP ${res.status}` };

    const type = res.headers.get("content-type") ?? "";
    if (!type.includes("html")) return { url, status: res.status, error: "Not an HTML page" };

    const buf = await res.arrayBuffer();
    if (buf.byteLength > MAX_BYTES) {
      return { url, status: res.status, error: "Page too large" };
    }
    return { url, status: res.status, html: new TextDecoder().decode(buf) };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return { url, status: 0, error: msg.includes("abort") ? "Timed out" : msg };
  } finally {
    clearTimeout(timer);
  }
}

/* ------------------------- html -> meaningful text ------------------------- */

/**
 * Strips everything that changes without meaning — scripts, styles, nav chrome,
 * cookie banners, build hashes, CSRF tokens, timestamps. What survives is the
 * copy a human would actually read, which is what we want to diff.
 */
export function extractText(html: string): string {
  let s = html;

  s = s.replace(/<!--[\s\S]*?-->/g, " ");
  s = s.replace(/<(script|style|noscript|svg|iframe|template)\b[\s\S]*?<\/\1>/gi, " ");
  s = s.replace(/<(header|nav|footer)\b[\s\S]*?<\/\1>/gi, " ");

  // Preserve block boundaries so sentences don't run together.
  s = s.replace(/<\/(p|div|section|li|h[1-6]|tr|br|td)>/gi, "\n");
  s = s.replace(/<br\s*\/?>/gi, "\n");
  s = s.replace(/<[^>]+>/g, " ");

  s = decodeEntities(s);

  // Volatile tokens that would otherwise fire a "change" on every crawl.
  s = s.replace(/\b[0-9a-f]{16,}\b/gi, " ");
  s = s.replace(/\b\d{4}-\d{2}-\d{2}T[\d:.]+Z?\b/g, " ");
  s = s.replace(/\b(?:19|20)\d{2}\b(?=\s*(?:©|All rights))/g, " ");

  return s
    .split("\n")
    .map((line) => line.replace(/[ \t ]+/g, " ").trim())
    .filter((line) => line.length > 1)
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function decodeEntities(s: string): string {
  const named: Record<string, string> = {
    amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ",
    mdash: "—", ndash: "–", hellip: "…", rsquo: "’", lsquo: "‘",
    ldquo: "“", rdquo: "”", times: "×", trade: "™", reg: "®", copy: "©",
  };
  return s
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&([a-z]+);/gi, (m, name) => named[name.toLowerCase()] ?? m);
}

export function hashText(text: string): string {
  return createHash("sha256").update(text).digest("hex").slice(0, 32);
}

/* --------------------------- deterministic facts --------------------------- */

export interface PageFacts {
  prices: string[];
  planNames: string[];
  title?: string;
}

const PLAN_WORDS =
  /\b(free|starter|basic|essential|standard|pro|professional|plus|premium|growth|business|team|scale|advanced|enterprise|ultimate)\b/gi;

/**
 * Pulled with regex, not the model. Prices are the highest-stakes field on the
 * card, so they must be exact and reproducible rather than paraphrased.
 */
export function extractFacts(html: string, text: string): PageFacts {
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const prices = new Set<string>();

  for (const m of text.matchAll(/(?:[$€£])\s?\d[\d,]*(?:\.\d{2})?(?:\s?\/\s?\w+)?/g)) {
    prices.add(m[0].replace(/\s+/g, ""));
  }

  const planNames = new Set<string>();
  for (const m of text.matchAll(PLAN_WORDS)) {
    planNames.add(m[0][0].toUpperCase() + m[0].slice(1).toLowerCase());
  }

  return {
    prices: [...prices].slice(0, 40),
    planNames: [...planNames].slice(0, 15),
    title: titleMatch ? decodeEntities(titleMatch[1]).trim().slice(0, 200) : undefined,
  };
}

/* ---------------------------- source discovery ----------------------------- */

export interface DiscoveredSource {
  url: string;
  kind: "pricing" | "homepage" | "features" | "changelog" | "careers" | "docs" | "blog" | "other";
}

const CANDIDATES: { paths: string[]; kind: DiscoveredSource["kind"] }[] = [
  { paths: ["/pricing", "/plans", "/pricing/"], kind: "pricing" },
  { paths: ["/"], kind: "homepage" },
  { paths: ["/features", "/product", "/platform"], kind: "features" },
  { paths: ["/changelog", "/whats-new", "/releases", "/updates"], kind: "changelog" },
  { paths: ["/careers", "/jobs", "/company/careers"], kind: "careers" },
];

export function normalizeDomain(input: string): string {
  let d = input.trim().toLowerCase();
  d = d.replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/\/.*$/, "");
  return d;
}

export function isValidDomain(domain: string): boolean {
  return /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/.test(domain);
}

/**
 * Probes the handful of pages that actually carry competitive signal. We only
 * keep what resolves, so a card is never padded with dead links.
 */
export async function discoverSources(domain: string): Promise<DiscoveredSource[]> {
  const base = `https://${domain}`;
  const found: DiscoveredSource[] = [];

  for (const group of CANDIDATES) {
    for (const path of group.paths) {
      const url = `${base}${path}`;
      const page = await fetchPage(url);
      if (page.html && page.html.length > 500) {
        found.push({ url, kind: group.kind });
        break; // First hit per category wins; the rest are usually aliases.
      }
    }
  }

  // A homepage is the minimum viable source — never return nothing.
  if (!found.some((f) => f.kind === "homepage")) {
    found.push({ url: `${base}/`, kind: "homepage" });
  }
  return found;
}

/** Best-effort company name from the homepage title. */
export function guessName(domain: string, title?: string): string {
  if (title) {
    const cleaned = title.split(/[|–—\-:·]/)[0].trim();
    if (cleaned.length >= 2 && cleaned.length <= 40) return cleaned;
  }
  const root = domain.split(".")[0];
  return root.charAt(0).toUpperCase() + root.slice(1);
}
