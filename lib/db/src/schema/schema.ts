import { index, integer, pgTable, serial, text, uniqueIndex } from "drizzle-orm/pg-core";

export const qaRecords = pgTable("qa_records", {
  puzzleId: text("puzzle_id").primaryKey(),
  draftJson: text("draft_json").notNull(),
  reviewStatus: text("review_status").notNull(),
  revision: integer("revision").notNull().default(1),
  updatedAt: text("updated_at").notNull(),
});

export const qaRecordHistory = pgTable("qa_record_history", {
  id: serial("id").primaryKey(),
  puzzleId: text("puzzle_id").notNull(),
  revision: integer("revision").notNull(),
  draftJson: text("draft_json").notNull(),
  reviewStatus: text("review_status").notNull(),
  savedAt: text("saved_at").notNull(),
}, (table) => [
  uniqueIndex("idx_qa_record_history_puzzle_revision").on(table.puzzleId, table.revision),
]);

export const playtestRecords = pgTable("playtest_records", {
  sessionId: text("session_id").primaryKey(),
  bundleJson: text("bundle_json").notNull(),
  contentHash: text("content_hash").notNull(),
  attestationVersion: text("attestation_version").notNull(),
  importedAt: text("imported_at").notNull(),
}, (table) => [
  index("idx_playtest_records_imported_at").on(table.importedAt),
]);

export const acceptanceRunRecords = pgTable("acceptance_run_records", {
  runId: text("run_id").primaryKey(),
  runType: text("run_type").notNull(),
  targetId: text("target_id").notNull(),
  testerId: text("tester_id").notNull(),
  deviceLabel: text("device_label").notNull(),
  viewportWidth: integer("viewport_width").notNull(),
  checksJson: text("checks_json").notNull(),
  notes: text("notes").notNull(),
  outcome: text("outcome").notNull(),
  contentHash: text("content_hash").notNull(),
  attestationVersion: text("attestation_version").notNull(),
  createdAt: text("created_at").notNull(),
}, (table) => [
  index("idx_acceptance_run_records_created_at").on(table.createdAt),
]);

export const manchaUserProgress = pgTable("mancha_user_progress", {
  userId: text("user_id").primaryKey(),
  progressJson: text("progress_json").notNull(),
  version: integer("version").notNull().default(1),
  clientUpdatedAt: text("client_updated_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});

export const manchaUserEvents = pgTable("mancha_user_events", {
  userId: text("user_id").notNull(),
  eventId: text("event_id").notNull(),
  eventJson: text("event_json").notNull(),
  eventAt: text("event_at").notNull(),
  createdAt: text("created_at").notNull(),
}, (table) => [
  uniqueIndex("idx_mancha_user_events_user_event").on(table.userId, table.eventId),
  index("idx_mancha_user_events_user_event_at").on(table.userId, table.eventAt),
]);

export const localAuthUsers = pgTable("local_auth_users", {
  id: text("id").primaryKey(),
  email: text("email").notNull(),
  passwordHash: text("password_hash").notNull(),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
}, (table) => [
  uniqueIndex("idx_local_auth_users_email").on(table.email),
]);

export const localAuthSessions = pgTable("local_auth_sessions", {
  tokenHash: text("token_hash").primaryKey(),
  userId: text("user_id").notNull(),
  expiresAt: text("expires_at").notNull(),
  createdAt: text("created_at").notNull(),
}, (table) => [
  index("idx_local_auth_sessions_user_id").on(table.userId),
  index("idx_local_auth_sessions_expires_at").on(table.expiresAt),
]);
