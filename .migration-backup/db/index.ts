import { env } from "cloudflare:workers";
import { drizzle } from "drizzle-orm/d1";
import * as schema from "./schema";

export function getDb() {
  if (!env.DB) {
    throw new Error(
      "Cloudflare D1 binding `DB` is unavailable. Set the `d1` field in .openai/hosting.json to `DB` or let your control plane inject the real binding values before using the database."
    );
  }

  return drizzle(env.DB, { schema });
}

export function getD1() {
  if (!env.DB) {
    throw new Error(
      "Cloudflare D1 binding `DB` is unavailable. Set the `d1` field in .openai/hosting.json to `DB` before using the QA ledger."
    );
  }
  return env.DB;
}

export async function ensureQaLedgerSchema(db: D1Database) {
  await db.batch([
    db.prepare(`
      CREATE TABLE IF NOT EXISTS qa_records (
        puzzle_id TEXT PRIMARY KEY NOT NULL,
        draft_json TEXT NOT NULL,
        review_status TEXT NOT NULL,
        revision INTEGER NOT NULL DEFAULT 1,
        updated_at TEXT NOT NULL
      )
    `),
    db.prepare(`
      CREATE TABLE IF NOT EXISTS qa_record_history (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        puzzle_id TEXT NOT NULL,
        revision INTEGER NOT NULL,
        draft_json TEXT NOT NULL,
        review_status TEXT NOT NULL,
        saved_at TEXT NOT NULL
      )
    `),
    db.prepare(`
      CREATE UNIQUE INDEX IF NOT EXISTS idx_qa_record_history_puzzle_revision
      ON qa_record_history (puzzle_id, revision)
    `),
    db.prepare(`
      CREATE TABLE IF NOT EXISTS playtest_records (
        session_id TEXT PRIMARY KEY NOT NULL,
        bundle_json TEXT NOT NULL,
        content_hash TEXT NOT NULL,
        attestation_version TEXT NOT NULL,
        imported_at TEXT NOT NULL
      )
    `),
    db.prepare(`
      CREATE INDEX IF NOT EXISTS idx_playtest_records_imported_at
      ON playtest_records (imported_at)
    `),
    db.prepare(`
      CREATE TABLE IF NOT EXISTS acceptance_run_records (
        run_id TEXT PRIMARY KEY NOT NULL,
        run_type TEXT NOT NULL,
        target_id TEXT NOT NULL,
        tester_id TEXT NOT NULL,
        device_label TEXT NOT NULL,
        viewport_width INTEGER NOT NULL,
        checks_json TEXT NOT NULL,
        notes TEXT NOT NULL,
        outcome TEXT NOT NULL,
        content_hash TEXT NOT NULL,
        attestation_version TEXT NOT NULL,
        created_at TEXT NOT NULL
      )
    `),
    db.prepare(`
      CREATE INDEX IF NOT EXISTS idx_acceptance_run_records_created_at
      ON acceptance_run_records (created_at)
    `),
  ]);
}
