import { createClient, type Client } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import * as schema from "./schema";

/**
 * Local dev writes to ./riposte.db with no setup at all.
 * Production points DATABASE_URL at Turso (libsql://…) with DATABASE_AUTH_TOKEN.
 * Same driver, same SQL, no code change.
 */
const url = process.env.DATABASE_URL || "file:./riposte.db";
const authToken = process.env.DATABASE_AUTH_TOKEN;

declare global {
  // eslint-disable-next-line no-var
  var __riposteClient: Client | undefined;
  // eslint-disable-next-line no-var
  var __riposteReady: Promise<void> | undefined;
}

const client = globalThis.__riposteClient ?? createClient({ url, authToken });
if (process.env.NODE_ENV !== "production") globalThis.__riposteClient = client;

export const db = drizzle(client, { schema });

/**
 * Idempotent bootstrap. Keeps `npm run dev` a single command — no migrate step,
 * no "table not found" on a fresh clone. Safe to call on every request; the
 * promise is memoised per process.
 */
const DDL = [
  `CREATE TABLE IF NOT EXISTS orgs (
    id TEXT PRIMARY KEY, name TEXT NOT NULL,
    product_name TEXT, product_domain TEXT, positioning TEXT, icp TEXT,
    plan TEXT NOT NULL DEFAULT 'trial',
    subscription_status TEXT NOT NULL DEFAULT 'trialing',
    trial_ends_at INTEGER, stripe_customer_id TEXT, stripe_subscription_id TEXT,
    current_period_end INTEGER, cancel_at_period_end INTEGER NOT NULL DEFAULT 0,
    onboarded_at INTEGER, created_at INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY, email TEXT NOT NULL, password_hash TEXT NOT NULL, name TEXT,
    org_id TEXT NOT NULL, role TEXT NOT NULL DEFAULT 'member', created_at INTEGER NOT NULL)`,
  `CREATE UNIQUE INDEX IF NOT EXISTS users_email_idx ON users (email)`,
  `CREATE INDEX IF NOT EXISTS users_org_idx ON users (org_id)`,
  `CREATE TABLE IF NOT EXISTS sessions (
    id TEXT PRIMARY KEY, user_id TEXT NOT NULL, expires_at INTEGER NOT NULL,
    created_at INTEGER NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS sessions_user_idx ON sessions (user_id)`,
  `CREATE TABLE IF NOT EXISTS competitors (
    id TEXT PRIMARY KEY, org_id TEXT NOT NULL, name TEXT NOT NULL, domain TEXT NOT NULL,
    share_token TEXT NOT NULL, share_enabled INTEGER NOT NULL DEFAULT 1,
    status TEXT NOT NULL DEFAULT 'pending', last_checked_at INTEGER, created_at INTEGER NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS competitors_org_idx ON competitors (org_id)`,
  `CREATE UNIQUE INDEX IF NOT EXISTS competitors_share_idx ON competitors (share_token)`,
  `CREATE TABLE IF NOT EXISTS sources (
    id TEXT PRIMARY KEY, competitor_id TEXT NOT NULL, url TEXT NOT NULL,
    kind TEXT NOT NULL DEFAULT 'other', enabled INTEGER NOT NULL DEFAULT 1,
    last_status INTEGER, last_error TEXT, last_fetched_at INTEGER, created_at INTEGER NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS sources_competitor_idx ON sources (competitor_id)`,
  `CREATE TABLE IF NOT EXISTS snapshots (
    id TEXT PRIMARY KEY, source_id TEXT NOT NULL, content_hash TEXT NOT NULL,
    text TEXT NOT NULL, facts TEXT, captured_at INTEGER NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS snapshots_source_idx ON snapshots (source_id, captured_at)`,
  `CREATE TABLE IF NOT EXISTS changes (
    id TEXT PRIMARY KEY, competitor_id TEXT NOT NULL, source_id TEXT NOT NULL,
    kind TEXT NOT NULL, significance INTEGER NOT NULL DEFAULT 0, headline TEXT NOT NULL,
    detail TEXT, so_what TEXT, diff_added TEXT, diff_removed TEXT, detected_at INTEGER NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS changes_competitor_idx ON changes (competitor_id, detected_at)`,
  `CREATE TABLE IF NOT EXISTS battlecards (
    id TEXT PRIMARY KEY, competitor_id TEXT NOT NULL, version INTEGER NOT NULL DEFAULT 1,
    content TEXT NOT NULL, generated_at INTEGER NOT NULL)`,
  `CREATE UNIQUE INDEX IF NOT EXISTS battlecards_competitor_idx ON battlecards (competitor_id)`,
  `CREATE TABLE IF NOT EXISTS battlecard_versions (
    id TEXT PRIMARY KEY, competitor_id TEXT NOT NULL, version INTEGER NOT NULL,
    content TEXT NOT NULL, change_summary TEXT, created_at INTEGER NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS bcv_competitor_idx ON battlecard_versions (competitor_id, version)`,
];

async function bootstrap() {
  for (const stmt of DDL) await client.execute(stmt);
}

export function ready(): Promise<void> {
  if (!globalThis.__riposteReady) globalThis.__riposteReady = bootstrap();
  return globalThis.__riposteReady;
}

export { schema };
