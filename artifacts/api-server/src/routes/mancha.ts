import { createHash } from "node:crypto";
import { Router, type IRouter, type Request, type Response } from "express";
import pg from "pg";
import {
  clearQaSessionCookie,
  isQaCookieAuthorized,
  qaSessionCookie,
  qaSessionToken,
  secureTextEqual,
} from "../mancha/qa-auth";
import {
  isQaPuzzleId,
  QA_LEDGER_SCHEMA_VERSION,
} from "../mancha/qa-ledger-contract";
import { evaluateQaReview } from "../mancha/qa-logic";
import { normalizeQaRecordDraft } from "../mancha/qa-records";
import {
  PLAYTEST_ATTESTATION_VERSION,
  PLAYTEST_LEDGER_MAXIMUM,
  PLAYTEST_LEDGER_SCHEMA_VERSION,
} from "../mancha/playtest-ledger-contract";
import {
  normalizePlaytestBundle,
  playtestSessionId,
  type PlaytestLike,
} from "../mancha/playtest-records";
import {
  ACCEPTANCE_ATTESTATION_VERSION,
  ACCEPTANCE_LEDGER_MAXIMUM,
  ACCEPTANCE_LEDGER_SCHEMA_VERSION,
  MOBILE_FULL_FLOW_TARGET,
  OFFLINE_WEAK_NETWORK_TARGET,
  REWARD_VIDEO_TARGETS,
  acceptanceRunOutcome,
  normalizeAcceptanceRunInput,
  type AcceptanceRunType,
} from "../mancha/acceptance-run-contract";

const router: IRouter = Router();
const noStore = { "cache-control": "no-store" };
const { Pool } = pg;
let databasePool: InstanceType<typeof Pool> | null = null;

const qaPassword = () => process.env.QA_WORKBENCH_PASSWORD ?? "";
const isSecure = (req: Request) =>
  req.secure || req.headers["x-forwarded-proto"] === "https";
const sha256 = (value: string) =>
  createHash("sha256").update(value).digest("hex");

function getPool() {
  if (databasePool) return databasePool;
  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL is not configured");
  }
  databasePool = new Pool({ connectionString: process.env.DATABASE_URL });
  return databasePool;
}

async function ensureLedgerSchema() {
  const pool = getPool();
  await pool.query(`
    CREATE TABLE IF NOT EXISTS qa_records (
      puzzle_id TEXT PRIMARY KEY NOT NULL,
      draft_json TEXT NOT NULL,
      review_status TEXT NOT NULL,
      revision INTEGER NOT NULL DEFAULT 1,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS qa_record_history (
      id SERIAL PRIMARY KEY,
      puzzle_id TEXT NOT NULL,
      revision INTEGER NOT NULL,
      draft_json TEXT NOT NULL,
      review_status TEXT NOT NULL,
      saved_at TEXT NOT NULL
    );
    CREATE UNIQUE INDEX IF NOT EXISTS idx_qa_record_history_puzzle_revision
      ON qa_record_history (puzzle_id, revision);
    CREATE TABLE IF NOT EXISTS playtest_records (
      session_id TEXT PRIMARY KEY NOT NULL,
      bundle_json TEXT NOT NULL,
      content_hash TEXT NOT NULL,
      attestation_version TEXT NOT NULL,
      imported_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_playtest_records_imported_at
      ON playtest_records (imported_at);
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
    );
    CREATE INDEX IF NOT EXISTS idx_acceptance_run_records_created_at
      ON acceptance_run_records (created_at)
  `);
}

async function authorized(req: Request) {
  return isQaCookieAuthorized(req.headers.cookie ?? null, qaPassword());
}

async function requireQa(req: Request, res: Response) {
  if (await authorized(req)) return true;
  res.status(401).set(noStore).json({ error: "qa_auth_required" });
  return false;
}

router.get("/qa-auth", async (req, res) => {
  res.set(noStore).json({ authorized: await authorized(req) });
});

router.post("/qa-auth", async (req, res) => {
  const password = qaPassword();
  if (!password) {
    res.status(503).set(noStore).json({ error: "qa_password_not_configured" });
    return;
  }
  const submitted = typeof req.body?.password === "string" ? req.body.password : "";
  if (!(await secureTextEqual(submitted, password))) {
    res.status(401).set(noStore).json({ error: "invalid_password" });
    return;
  }
  res
    .set(noStore)
    .set("set-cookie", qaSessionCookie(await qaSessionToken(password), isSecure(req)))
    .json({ authorized: true });
});

router.delete("/qa-auth", (req, res) => {
  res
    .set(noStore)
    .set("set-cookie", clearQaSessionCookie(isSecure(req)))
    .json({ authorized: false });
});

function qaRow(row: Record<string, unknown>) {
  const draft = normalizeQaRecordDraft(JSON.parse(String(row.draft_json)));
  return {
    puzzleId: row.puzzle_id,
    draft,
    reviewStatus: evaluateQaReview(draft),
    revision: Number(row.revision),
    historyCount: Number(row.history_count),
    updatedAt: row.updated_at,
  };
}

async function allQaRows() {
  await ensureLedgerSchema();
  const pool = getPool();
  return pool.query(`
    SELECT current.*, (
      SELECT COUNT(*) FROM qa_record_history history
      WHERE history.puzzle_id = current.puzzle_id
    ) AS history_count
    FROM qa_records current
    ORDER BY puzzle_id ASC
  `);
}

const qaResponse = (records: unknown[]) => ({
  schemaVersion: QA_LEDGER_SCHEMA_VERSION,
  persistence: "project_d1",
  productionStateWriteAllowed: false,
  records,
});

router.get("/qa-ledger", async (req, res) => {
  if (!(await requireQa(req, res))) return;
  try {
    const result = await allQaRows();
    res.json(qaResponse(result.rows.map(qaRow)));
  } catch (error) {
    req.log.error({ error }, "Unable to read QA ledger");
    res.status(503).json({ error: "project_qa_ledger_unavailable", productionStateWriteAllowed: false });
  }
});

router.post("/qa-ledger", async (req, res) => {
  if (!(await requireQa(req, res))) return;
  const { puzzleId, draft: rawDraft, baseRevision: rawRevision } = req.body ?? {};
  if (!isQaPuzzleId(puzzleId)) {
    res.status(400).json({ error: "unknown_puzzle" });
    return;
  }
  const baseRevision = Number.isInteger(rawRevision) && rawRevision >= 0 ? rawRevision : -1;
  if (baseRevision < 0) {
    res.status(400).json({ error: "invalid_base_revision" });
    return;
  }
  let client;
  try {
    await ensureLedgerSchema();
    const pool = getPool();
    client = await pool.connect();
    await client.query("BEGIN");
    const existing = await client.query(
      "SELECT * FROM qa_records WHERE puzzle_id = $1 FOR UPDATE",
      [puzzleId],
    );
    const current = existing.rows[0];
    if (Number(current?.revision ?? 0) !== baseRevision) {
      await client.query("ROLLBACK");
      res.status(409).json({ error: "revision_conflict", current: current ? qaRow({ ...current, history_count: 0 }) : null });
      return;
    }
    const savedAt = new Date().toISOString();
    const draft = normalizeQaRecordDraft({ ...(rawDraft && typeof rawDraft === "object" ? rawDraft : {}), updatedAt: savedAt });
    const reviewStatus = evaluateQaReview(draft);
    const draftJson = JSON.stringify(draft);
    const nextRevision = baseRevision + 1;
    await client.query(`
      INSERT INTO qa_records (puzzle_id, draft_json, review_status, revision, updated_at)
      VALUES ($1, $2, $3, $4, $5)
      ON CONFLICT (puzzle_id) DO UPDATE SET
        draft_json = EXCLUDED.draft_json,
        review_status = EXCLUDED.review_status,
        revision = EXCLUDED.revision,
        updated_at = EXCLUDED.updated_at
    `, [puzzleId, draftJson, reviewStatus, nextRevision, savedAt]);
    await client.query(`
      INSERT INTO qa_record_history (puzzle_id, revision, draft_json, review_status, saved_at)
      VALUES ($1, $2, $3, $4, $5)
      ON CONFLICT (puzzle_id, revision) DO NOTHING
    `, [puzzleId, nextRevision, draftJson, reviewStatus, savedAt]);
    await client.query("COMMIT");
    const stored = await pool.query(`
      SELECT current.*, (
        SELECT COUNT(*) FROM qa_record_history history
        WHERE history.puzzle_id = current.puzzle_id
      ) AS history_count
      FROM qa_records current WHERE puzzle_id = $1
    `, [puzzleId]);
    res.json(qaResponse(stored.rows.map(qaRow)));
  } catch (error) {
    await client?.query("ROLLBACK").catch(() => undefined);
    req.log.error({ error }, "Unable to save QA ledger");
    res.status(503).json({ error: "project_qa_ledger_unavailable", productionStateWriteAllowed: false });
  } finally {
    client?.release();
  }
});

function playtestRow(row: Record<string, unknown>) {
  const bundle = normalizePlaytestBundle(JSON.parse(String(row.bundle_json)));
  if (!bundle || playtestSessionId(bundle) !== row.session_id) return null;
  return {
    sessionId: row.session_id,
    bundle,
    contentHash: row.content_hash,
    attestationVersion: row.attestation_version,
    importedAt: row.imported_at,
  };
}

async function allPlaytests() {
  await ensureLedgerSchema();
  const pool = getPool();
  const result = await pool.query(
    "SELECT * FROM playtest_records ORDER BY imported_at ASC, session_id ASC LIMIT 10",
  );
  return result.rows.map(playtestRow).filter(Boolean);
}

const playtestResponse = (records: unknown[], importSummary?: unknown) => ({
  schemaVersion: PLAYTEST_LEDGER_SCHEMA_VERSION,
  persistence: "project_d1",
  identity: "anonymous_session_without_account",
  maximumRecords: PLAYTEST_LEDGER_MAXIMUM,
  attestationRequired: true,
  records,
  ...(importSummary ? { importSummary } : {}),
});

router.get("/playtest-ledger", async (req, res) => {
  if (!(await requireQa(req, res))) return;
  try {
    res.json(playtestResponse(await allPlaytests()));
  } catch (error) {
    req.log.error({ error }, "Unable to read playtest ledger");
    res.status(503).json({ error: "project_playtest_ledger_unavailable" });
  }
});

router.post("/playtest-ledger", async (req, res) => {
  if (!(await requireQa(req, res))) return;
  const { bundles, attestation } = req.body ?? {};
  if (attestation?.confirmed !== true || attestation.version !== PLAYTEST_ATTESTATION_VERSION) {
    res.status(412).json({ error: "human_playtest_attestation_required" });
    return;
  }
  if (!Array.isArray(bundles) || bundles.length === 0) {
    res.status(400).json({ error: "bundles_required" });
    return;
  }
  try {
    await ensureLedgerSchema();
    const pool = getPool();
    const existing = await allPlaytests();
    const existingBySession = new Map(existing.map((item: any) => [item.sessionId, item]));
    const incomingSessions = new Set<string>();
    const summary = { accepted: 0, duplicates: 0, conflicts: 0, invalid: 0, overflow: Math.max(0, bundles.length - 20) };
    for (const raw of bundles.slice(0, 20)) {
      const bundle = normalizePlaytestBundle(raw);
      const sessionId = bundle ? playtestSessionId(bundle) : "";
      if (!bundle || !sessionId) { summary.invalid += 1; continue; }
      const bundleJson = JSON.stringify(bundle);
      const contentHash = sha256(bundleJson);
      if (incomingSessions.has(sessionId)) { summary.duplicates += 1; continue; }
      incomingSessions.add(sessionId);
      const prior: any = existingBySession.get(sessionId);
      if (prior) {
        if (prior.contentHash === contentHash) summary.duplicates += 1;
        else summary.conflicts += 1;
        continue;
      }
      if (existingBySession.size >= PLAYTEST_LEDGER_MAXIMUM) { summary.overflow += 1; continue; }
      const importedAt = new Date().toISOString();
      const inserted = await pool.query(`
        INSERT INTO playtest_records
          (session_id, bundle_json, content_hash, attestation_version, imported_at)
        VALUES ($1, $2, $3, $4, $5)
        ON CONFLICT (session_id) DO NOTHING
      `, [sessionId, bundleJson, contentHash, PLAYTEST_ATTESTATION_VERSION, importedAt]);
      if (inserted.rowCount) {
        summary.accepted += 1;
        existingBySession.set(sessionId, { sessionId, bundle, contentHash, importedAt });
      } else summary.duplicates += 1;
    }
    res.status(summary.accepted > 0 ? 201 : 200).json(playtestResponse(await allPlaytests(), summary));
  } catch (error) {
    req.log.error({ error }, "Unable to save playtest ledger");
    res.status(503).json({ error: "project_playtest_ledger_unavailable" });
  }
});

const allowedTargets: Record<AcceptanceRunType, readonly string[]> = {
  mobile_full_flow: [MOBILE_FULL_FLOW_TARGET],
  reward_video_av: REWARD_VIDEO_TARGETS,
  offline_weak_network: [OFFLINE_WEAK_NETWORK_TARGET],
};

function acceptanceRow(row: Record<string, unknown>) {
  const run = normalizeAcceptanceRunInput({
    runId: row.run_id,
    runType: row.run_type,
    targetId: row.target_id,
    testerId: row.tester_id,
    deviceLabel: row.device_label,
    viewportWidth: Number(row.viewport_width),
    checks: JSON.parse(String(row.checks_json)),
    notes: row.notes,
  }, allowedTargets);
  if (!run) return null;
  return {
    ...run,
    outcome: row.outcome,
    contentHash: row.content_hash,
    attestationVersion: row.attestation_version,
    createdAt: row.created_at,
  };
}

async function allAcceptance() {
  await ensureLedgerSchema();
  const pool = getPool();
  const result = await pool.query(
    "SELECT * FROM acceptance_run_records ORDER BY created_at DESC, run_id ASC LIMIT 200",
  );
  return result.rows.map(acceptanceRow).filter(Boolean);
}

const acceptanceResponse = (records: unknown[], duplicate?: boolean) => ({
  schemaVersion: ACCEPTANCE_LEDGER_SCHEMA_VERSION,
  persistence: "project_d1",
  appendOnly: true,
  maximumRecords: ACCEPTANCE_LEDGER_MAXIMUM,
  attestationRequired: true,
  productionStateWriteAllowed: false,
  releaseStateWriteAllowed: false,
  records,
  ...(duplicate === undefined ? {} : { duplicate }),
});

router.get("/acceptance-ledger", async (req, res) => {
  if (!(await requireQa(req, res))) return;
  try {
    res.json(acceptanceResponse(await allAcceptance()));
  } catch (error) {
    req.log.error({ error }, "Unable to read acceptance ledger");
    res.status(503).json({ error: "project_acceptance_ledger_unavailable" });
  }
});

router.post("/acceptance-ledger", async (req, res) => {
  if (!(await requireQa(req, res))) return;
  const { run: rawRun, attestation } = req.body ?? {};
  if (attestation?.confirmed !== true || attestation.version !== ACCEPTANCE_ATTESTATION_VERSION) {
    res.status(412).json({ error: "human_acceptance_attestation_required" });
    return;
  }
  const run = normalizeAcceptanceRunInput(rawRun, allowedTargets);
  if (!run) {
    res.status(400).json({ error: "invalid_acceptance_run" });
    return;
  }
  try {
    await ensureLedgerSchema();
    const pool = getPool();
    const contentHash = sha256(JSON.stringify(run));
    const prior = await pool.query(
      "SELECT content_hash FROM acceptance_run_records WHERE run_id = $1",
      [run.runId],
    );
    if (prior.rows[0]) {
      if (prior.rows[0].content_hash !== contentHash) {
        res.status(409).json({ error: "run_id_conflict" });
        return;
      }
      res.json(acceptanceResponse(await allAcceptance(), true));
      return;
    }
    const count = await pool.query("SELECT COUNT(*)::int AS count FROM acceptance_run_records");
    if (Number(count.rows[0]?.count ?? 0) >= ACCEPTANCE_LEDGER_MAXIMUM) {
      res.status(409).json({ error: "acceptance_ledger_full" });
      return;
    }
    const createdAt = new Date().toISOString();
    const outcome = acceptanceRunOutcome(run.runType, run.checks);
    await pool.query(`
      INSERT INTO acceptance_run_records
        (run_id, run_type, target_id, tester_id, device_label, viewport_width,
         checks_json, notes, outcome, content_hash, attestation_version, created_at)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
    `, [
      run.runId, run.runType, run.targetId, run.testerId, run.deviceLabel,
      run.viewportWidth, JSON.stringify(run.checks), run.notes, outcome,
      contentHash, ACCEPTANCE_ATTESTATION_VERSION, createdAt,
    ]);
    res.status(201).json(acceptanceResponse(await allAcceptance(), false));
  } catch (error) {
    req.log.error({ error }, "Unable to save acceptance ledger");
    res.status(503).json({ error: "project_acceptance_ledger_unavailable" });
  }
});

export default router;