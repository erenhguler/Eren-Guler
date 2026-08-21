import { scrypt as _scrypt, randomBytes, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { cookies } from "next/headers";
import { eq, and, gt } from "drizzle-orm";
import { db, ready } from "./db";
import { users, sessions, orgs, type User, type Org } from "./db/schema";
import { id, token } from "./ids";
import { TRIAL_DAYS } from "./plans";

const scrypt = promisify(_scrypt) as (
  pw: string | Buffer,
  salt: string | Buffer,
  keylen: number,
) => Promise<Buffer>;

const SESSION_COOKIE = "riposte_session";
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 30;
const KEYLEN = 64;

/* -------------------------------- passwords ------------------------------- */

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString("hex");
  const derived = await scrypt(password, salt, KEYLEN);
  return `scrypt:${salt}:${derived.toString("hex")}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [scheme, salt, hash] = stored.split(":");
  if (scheme !== "scrypt" || !salt || !hash) return false;
  const derived = await scrypt(password, salt, KEYLEN);
  const expected = Buffer.from(hash, "hex");
  // Length check first: timingSafeEqual throws on a mismatch.
  if (expected.length !== derived.length) return false;
  return timingSafeEqual(derived, expected);
}

/* --------------------------------- sessions -------------------------------- */

export async function createSession(userId: string): Promise<string> {
  const sid = token(32);
  await db.insert(sessions).values({
    id: sid,
    userId,
    expiresAt: Date.now() + SESSION_TTL_MS,
    createdAt: Date.now(),
  });
  const jar = await cookies();
  jar.set(SESSION_COOKIE, sid, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_TTL_MS / 1000,
  });
  return sid;
}

export async function destroySession(): Promise<void> {
  const jar = await cookies();
  const sid = jar.get(SESSION_COOKIE)?.value;
  if (sid) {
    await ready();
    await db.delete(sessions).where(eq(sessions.id, sid));
  }
  jar.delete(SESSION_COOKIE);
}

export interface Principal {
  user: User;
  org: Org;
}

/** Resolves the caller, or null. Never throws — callers decide how to redirect. */
export async function currentPrincipal(): Promise<Principal | null> {
  await ready();
  const jar = await cookies();
  const sid = jar.get(SESSION_COOKIE)?.value;
  if (!sid) return null;

  const [row] = await db
    .select({ user: users, org: orgs })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .innerJoin(orgs, eq(orgs.id, users.orgId))
    .where(and(eq(sessions.id, sid), gt(sessions.expiresAt, Date.now())))
    .limit(1);

  return row ?? null;
}

/* ------------------------------- registration ------------------------------ */

export interface SignupInput {
  email: string;
  password: string;
  name?: string;
  company?: string;
}

export type SignupResult =
  | { ok: true; user: User }
  | { ok: false; error: string };

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function validateSignup(input: SignupInput): string | null {
  const email = normalizeEmail(input.email ?? "");
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return "Enter a valid email address.";
  if (!input.password || input.password.length < 8)
    return "Password must be at least 8 characters.";
  return null;
}

export async function signup(input: SignupInput): Promise<SignupResult> {
  await ready();
  const invalid = validateSignup(input);
  if (invalid) return { ok: false, error: invalid };

  const email = normalizeEmail(input.email);
  const [existing] = await db.select().from(users).where(eq(users.email, email)).limit(1);
  if (existing) return { ok: false, error: "An account with that email already exists." };

  const orgId = id("org");
  const companyName =
    input.company?.trim() || input.name?.trim() || email.split("@")[1].split(".")[0];

  await db.insert(orgs).values({
    id: orgId,
    name: companyName,
    plan: "trial",
    subscriptionStatus: "trialing",
    trialEndsAt: Date.now() + TRIAL_DAYS * 24 * 60 * 60 * 1000,
    createdAt: Date.now(),
  });

  const user: typeof users.$inferInsert = {
    id: id("usr"),
    email,
    passwordHash: await hashPassword(input.password),
    name: input.name?.trim() || null,
    orgId,
    role: "owner",
    createdAt: Date.now(),
  };
  await db.insert(users).values(user);

  const [created] = await db.select().from(users).where(eq(users.id, user.id)).limit(1);
  return { ok: true, user: created };
}

export async function login(
  email: string,
  password: string,
): Promise<{ ok: true; user: User } | { ok: false; error: string }> {
  await ready();
  const [user] = await db
    .select()
    .from(users)
    .where(eq(users.email, normalizeEmail(email)))
    .limit(1);

  // Same message either way so the form can't be used to enumerate accounts.
  const generic = "Incorrect email or password.";
  if (!user) {
    // Burn comparable time so a missing account isn't detectable by latency.
    await hashPassword(password || "x");
    return { ok: false, error: generic };
  }
  if (!(await verifyPassword(password, user.passwordHash))) return { ok: false, error: generic };
  return { ok: true, user };
}
