import { index, integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

export const qaRecords = sqliteTable("qa_records", {
  puzzleId: text("puzzle_id").primaryKey(),
  draftJson: text("draft_json").notNull(),
  reviewStatus: text("review_status").notNull(),
  revision: integer("revision").notNull().default(1),
  updatedAt: text("updated_at").notNull(),
});

export const qaRecordHistory = sqliteTable("qa_record_history", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  puzzleId: text("puzzle_id").notNull(),
  revision: integer("revision").notNull(),
  draftJson: text("draft_json").notNull(),
  reviewStatus: text("review_status").notNull(),
  savedAt: text("saved_at").notNull(),
}, (table) => [
  uniqueIndex("idx_qa_record_history_puzzle_revision").on(table.puzzleId, table.revision),
]);

export const playtestRecords = sqliteTable("playtest_records", {
  sessionId: text("session_id").primaryKey(),
  bundleJson: text("bundle_json").notNull(),
  contentHash: text("content_hash").notNull(),
  attestationVersion: text("attestation_version").notNull(),
  importedAt: text("imported_at").notNull(),
}, (table) => [
  index("idx_playtest_records_imported_at").on(table.importedAt),
]);

export const acceptanceRunRecords = sqliteTable("acceptance_run_records", {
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
