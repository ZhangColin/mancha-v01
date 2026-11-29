import { ensureQaLedgerSchema, getD1 } from "../../../db";
import {
  isQaPuzzleId,
  QA_LEDGER_SCHEMA_VERSION,
  type QaLedgerRecord,
} from "../../qa-ledger-contract";
import { evaluateQaReview } from "../../qa-logic";
import { normalizeQaRecordDraft } from "../../qa-records";
import { rejectUnauthorizedQaRequest } from "../../qa-auth-server";

type StoredQaRecord = {
  puzzle_id: string;
  draft_json: string;
  review_status: string;
  revision: number;
  updated_at: string;
  history_count: number;
};

function responseBody(records: QaLedgerRecord[]) {
  return {
    schemaVersion: QA_LEDGER_SCHEMA_VERSION,
    persistence: "project_d1" as const,
    productionStateWriteAllowed: false as const,
    records,
  };
}

function storedToRecord(row: StoredQaRecord): QaLedgerRecord {
  const draft = normalizeQaRecordDraft(JSON.parse(row.draft_json));
  return {
    puzzleId: row.puzzle_id,
    draft,
    reviewStatus: evaluateQaReview(draft),
    revision: row.revision,
    historyCount: row.history_count,
    updatedAt: row.updated_at,
  };
}

async function readRecord(db: D1Database, puzzleId: string) {
  return db.prepare(`
    SELECT
      current.puzzle_id,
      current.draft_json,
      current.review_status,
      current.revision,
      current.updated_at,
      (SELECT COUNT(*) FROM qa_record_history history WHERE history.puzzle_id = current.puzzle_id) AS history_count
    FROM qa_records current
    WHERE puzzle_id = ?
  `).bind(puzzleId).first<StoredQaRecord>();
}

export async function GET(request: Request) {
  const unauthorized = await rejectUnauthorizedQaRequest(request);
  if (unauthorized) return unauthorized;
  try {
    const db = getD1();
    await ensureQaLedgerSchema(db);
    const result = await db.prepare(`
      SELECT
        current.puzzle_id,
        current.draft_json,
        current.review_status,
        current.revision,
        current.updated_at,
        (SELECT COUNT(*) FROM qa_record_history history WHERE history.puzzle_id = current.puzzle_id) AS history_count
      FROM qa_records current
      ORDER BY puzzle_id ASC
    `).all<StoredQaRecord>();
    return Response.json(responseBody(result.results.map(storedToRecord)));
  } catch {
    return Response.json(
      { error: "project_qa_ledger_unavailable", productionStateWriteAllowed: false },
      { status: 503 },
    );
  }
}

export async function POST(request: Request) {
  const unauthorized = await rejectUnauthorizedQaRequest(request);
  if (unauthorized) return unauthorized;
  try {
    if (!(request.headers.get("content-type") ?? "").includes("application/json")) {
      return Response.json({ error: "json_required" }, { status: 415 });
    }
    const rawBody = await request.text();
    if (rawBody.length > 64_000) {
      return Response.json({ error: "payload_too_large" }, { status: 413 });
    }
    const payload = JSON.parse(rawBody) as {
      puzzleId?: unknown;
      draft?: unknown;
      baseRevision?: unknown;
    };
    if (!isQaPuzzleId(payload.puzzleId)) {
      return Response.json({ error: "unknown_puzzle" }, { status: 400 });
    }
    const baseRevision = typeof payload.baseRevision === "number"
      && Number.isInteger(payload.baseRevision)
      && payload.baseRevision >= 0
      ? payload.baseRevision
      : -1;
    if (baseRevision < 0) {
      return Response.json({ error: "invalid_base_revision" }, { status: 400 });
    }

    const db = getD1();
    await ensureQaLedgerSchema(db);
    const existing = await readRecord(db, payload.puzzleId);
    if ((existing?.revision ?? 0) !== baseRevision) {
      return Response.json({
        error: "revision_conflict",
        current: existing ? storedToRecord(existing) : null,
      }, { status: 409 });
    }

    const savedAt = new Date().toISOString();
    const draft = normalizeQaRecordDraft({
      ...(payload.draft && typeof payload.draft === "object" ? payload.draft : {}),
      updatedAt: savedAt,
    });
    const reviewStatus = evaluateQaReview(draft);
    const draftJson = JSON.stringify(draft);
    const nextRevision = baseRevision + 1;

    if (baseRevision === 0) {
      await db.batch([
        db.prepare(`
          INSERT OR IGNORE INTO qa_records
            (puzzle_id, draft_json, review_status, revision, updated_at)
          VALUES (?, ?, ?, 1, ?)
        `).bind(payload.puzzleId, draftJson, reviewStatus, savedAt),
        db.prepare(`
          INSERT OR IGNORE INTO qa_record_history
            (puzzle_id, revision, draft_json, review_status, saved_at)
          SELECT puzzle_id, revision, draft_json, review_status, updated_at
          FROM qa_records
          WHERE puzzle_id = ? AND revision = 1 AND draft_json = ?
        `).bind(payload.puzzleId, draftJson),
      ]);
    } else {
      await db.batch([
        db.prepare(`
          UPDATE qa_records
          SET draft_json = ?, review_status = ?, revision = revision + 1, updated_at = ?
          WHERE puzzle_id = ? AND revision = ?
        `).bind(draftJson, reviewStatus, savedAt, payload.puzzleId, baseRevision),
        db.prepare(`
          INSERT OR IGNORE INTO qa_record_history
            (puzzle_id, revision, draft_json, review_status, saved_at)
          SELECT puzzle_id, revision, draft_json, review_status, updated_at
          FROM qa_records
          WHERE puzzle_id = ? AND revision = ?
        `).bind(payload.puzzleId, nextRevision),
      ]);
    }

    const stored = await readRecord(db, payload.puzzleId);
    if (!stored || stored.revision !== nextRevision || stored.draft_json !== draftJson) {
      return Response.json({
        error: "revision_conflict",
        current: stored ? storedToRecord(stored) : null,
      }, { status: 409 });
    }
    return Response.json(responseBody([storedToRecord(stored)]));
  } catch {
    return Response.json(
      { error: "project_qa_ledger_unavailable", productionStateWriteAllowed: false },
      { status: 503 },
    );
  }
}
