/**
 * Resolves the public origin. Prefers an explicit env value so redirects stay
 * correct behind proxies; falls back to the request's own origin.
 */
export function appUrl(req?: Request): string {
  const configured = process.env.NEXT_PUBLIC_APP_URL;
  if (configured) return configured.replace(/\/$/, "");
  if (req) {
    try {
      return new URL(req.url).origin;
    } catch {
      /* fall through */
    }
  }
  return "http://localhost:3000";
}
