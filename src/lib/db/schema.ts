import { sqliteTable, text, integer, index, uniqueIndex } from "drizzle-orm/sqlite-core";
import { relations } from "drizzle-orm";

const now = () => Date.now();

/* ---------------------------------- auth ---------------------------------- */

export const users = sqliteTable(
  "users",
  {
    id: text("id").primaryKey(),
    email: text("email").notNull(),
    passwordHash: text("password_hash").notNull(),
    name: text("name"),
    orgId: text("org_id").notNull(),
    role: text("role", { enum: ["owner", "member"] }).notNull().default("member"),
    createdAt: integer("created_at").notNull().$defaultFn(now),
  },
  (t) => [uniqueIndex("users_email_idx").on(t.email), index("users_org_idx").on(t.orgId)],
);

export const sessions = sqliteTable(
  "sessions",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").notNull(),
    expiresAt: integer("expires_at").notNull(),
    createdAt: integer("created_at").notNull().$defaultFn(now),
  },
  (t) => [index("sessions_user_idx").on(t.userId)],
);

/* -------------------------- organisation + billing ------------------------- */

export const orgs = sqliteTable("orgs", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),

  /** The customer's own product — everything is framed as "us vs them". */
  productName: text("product_name"),
  productDomain: text("product_domain"),
  /** Free-text positioning the analyst model uses to frame every card. */
  positioning: text("positioning"),
  icp: text("icp"),

  plan: text("plan", { enum: ["trial", "starter", "team", "scale"] }).notNull().default("trial"),
  subscriptionStatus: text("subscription_status", {
    enum: ["trialing", "active", "past_due", "canceled", "incomplete"],
  })
    .notNull()
    .default("trialing"),
  trialEndsAt: integer("trial_ends_at"),
  stripeCustomerId: text("stripe_customer_id"),
  stripeSubscriptionId: text("stripe_subscription_id"),
  currentPeriodEnd: integer("current_period_end"),
  cancelAtPeriodEnd: integer("cancel_at_period_end", { mode: "boolean" }).notNull().default(false),

  onboardedAt: integer("onboarded_at"),
  createdAt: integer("created_at").notNull().$defaultFn(now),
});

/* ------------------------------- competitors ------------------------------- */

export const competitors = sqliteTable(
  "competitors",
  {
    id: text("id").primaryKey(),
    orgId: text("org_id").notNull(),
    name: text("name").notNull(),
    domain: text("domain").notNull(),
    /** Public rep-facing battlecard link. Rotatable. */
    shareToken: text("share_token").notNull(),
    shareEnabled: integer("share_enabled", { mode: "boolean" }).notNull().default(true),
    status: text("status", { enum: ["pending", "ready", "error"] }).notNull().default("pending"),
    lastCheckedAt: integer("last_checked_at"),
    createdAt: integer("created_at").notNull().$defaultFn(now),
  },
  (t) => [
    index("competitors_org_idx").on(t.orgId),
    uniqueIndex("competitors_share_idx").on(t.shareToken),
  ],
);

/** A tracked page on a competitor's site. Kind drives how we weigh a change. */
export const sources = sqliteTable(
  "sources",
  {
    id: text("id").primaryKey(),
    competitorId: text("competitor_id").notNull(),
    url: text("url").notNull(),
    kind: text("kind", {
      enum: ["pricing", "homepage", "features", "changelog", "careers", "docs", "blog", "other"],
    })
      .notNull()
      .default("other"),
    enabled: integer("enabled", { mode: "boolean" }).notNull().default(true),
    lastStatus: integer("last_status"),
    lastError: text("last_error"),
    lastFetchedAt: integer("last_fetched_at"),
    createdAt: integer("created_at").notNull().$defaultFn(now),
  },
  (t) => [index("sources_competitor_idx").on(t.competitorId)],
);

/** Point-in-time capture of a source's meaningful text. */
export const snapshots = sqliteTable(
  "snapshots",
  {
    id: text("id").primaryKey(),
    sourceId: text("source_id").notNull(),
    contentHash: text("content_hash").notNull(),
    text: text("text").notNull(),
    /** Structured signals pulled deterministically (prices, plan names). JSON. */
    facts: text("facts"),
    capturedAt: integer("captured_at").notNull().$defaultFn(now),
  },
  (t) => [index("snapshots_source_idx").on(t.sourceId, t.capturedAt)],
);

/** A material, de-noised change between two snapshots. */
export const changes = sqliteTable(
  "changes",
  {
    id: text("id").primaryKey(),
    competitorId: text("competitor_id").notNull(),
    sourceId: text("source_id").notNull(),
    kind: text("kind").notNull(),
    /** 0-100. Below the noise floor we never surface it. */
    significance: integer("significance").notNull().default(0),
    headline: text("headline").notNull(),
    detail: text("detail"),
    /** What this means for sales — the part diff tools never produce. */
    soWhat: text("so_what"),
    diffAdded: text("diff_added"),
    diffRemoved: text("diff_removed"),
    detectedAt: integer("detected_at").notNull().$defaultFn(now),
  },
  (t) => [index("changes_competitor_idx").on(t.competitorId, t.detectedAt)],
);

/** The living artifact. One current row per competitor; history in versions. */
export const battlecards = sqliteTable(
  "battlecards",
  {
    id: text("id").primaryKey(),
    competitorId: text("competitor_id").notNull(),
    version: integer("version").notNull().default(1),
    /** BattlecardContent JSON — see lib/battlecard.ts */
    content: text("content").notNull(),
    generatedAt: integer("generated_at").notNull().$defaultFn(now),
  },
  (t) => [uniqueIndex("battlecards_competitor_idx").on(t.competitorId)],
);

export const battlecardVersions = sqliteTable(
  "battlecard_versions",
  {
    id: text("id").primaryKey(),
    competitorId: text("competitor_id").notNull(),
    version: integer("version").notNull(),
    content: text("content").notNull(),
    /** Human-readable summary of what moved since the previous version. */
    changeSummary: text("change_summary"),
    createdAt: integer("created_at").notNull().$defaultFn(now),
  },
  (t) => [index("bcv_competitor_idx").on(t.competitorId, t.version)],
);

/* --------------------------------- relations -------------------------------- */

export const orgsRelations = relations(orgs, ({ many }) => ({
  users: many(users),
  competitors: many(competitors),
}));

export const competitorsRelations = relations(competitors, ({ one, many }) => ({
  org: one(orgs, { fields: [competitors.orgId], references: [orgs.id] }),
  sources: many(sources),
  changes: many(changes),
  battlecard: one(battlecards, {
    fields: [competitors.id],
    references: [battlecards.competitorId],
  }),
}));

export const sourcesRelations = relations(sources, ({ one, many }) => ({
  competitor: one(competitors, { fields: [sources.competitorId], references: [competitors.id] }),
  snapshots: many(snapshots),
}));

export type User = typeof users.$inferSelect;
export type Org = typeof orgs.$inferSelect;
export type Competitor = typeof competitors.$inferSelect;
export type Source = typeof sources.$inferSelect;
export type Change = typeof changes.$inferSelect;
export type Battlecard = typeof battlecards.$inferSelect;
