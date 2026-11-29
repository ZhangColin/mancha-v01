import { ensureQaLedgerSchema, getD1 } from "../../../db";
import { rejectUnauthorizedQaRequest } from "../../qa-auth-server";
import contentManifest from "../../../public/data/content-manifest.json";
import {
  ACCEPTANCE_ATTESTATION_VERSION,
  ACCEPTANCE_LEDGER_MAXIMUM,
  ACCEPTANCE_LEDGER_SCHEMA_VERSION,
  MOBILE_FULL_FLOW_TARGET,
  OFFLINE_WEAK_NETWORK_TARGET,
  acceptanceRunOutcome,
  normalizeAcceptanceRunInput,
  type AcceptanceLedgerResponse,
  type AcceptanceRunRecord,
  type AcceptanceRunType,
} from "../../acceptance-run-contract";

type StoredAcceptanceRun = {
  run_id: string;
  run_type: AcceptanceRunType;
  target_id: string;
  tester_id: string;
  device_label: string;
  viewport_width: number;
  checks_json: string;
  notes: string;
  outcome: "passed" | "failed";
  content_hash: string;
  attestation_version: typeof ACCEPTANCE_ATTESTATION_VERSION;
  created_at: string;
};

const allowedTargets: Record<AcceptanceRunType, readonly string[]> = {
  mobile_full_flow: [MOBILE_FULL_FLOW_TARGET],
  reward_video_av: contentManifest.rewardVideos.map((video) => video.id),
  offline_weak_network: [OFFLINE_WEAK_NETWORK_TARGET],
};

function responseBody(records: AcceptanceRunRecord[], duplicate?: boolean): AcceptanceLedgerResponse {
  return {
    schemaVersion: ACCEPTANCE_LEDGER_SCHEMA_VERSION,
    persistence: "project_d1",
    appendOnly: true,
    maximumRecords: ACCEPTANCE_LEDGER_MAXIMUM,
    attestationRequired: true,
    productionStateWriteAllowed: false,
    releaseStateWriteAllowed: false,
    records,
    ...(duplicate === undefined ? {} : { duplicate }),
  };
}

function storedToRecord(row: StoredAcceptanceRun): AcceptanceRunRecord | null {
  if (row.attestation_version !== ACCEPTANCE_ATTESTATION_VERSION) return null;
  let checks: unknown;
  try {
    checks = JSON.parse(row.checks_json);
  } catch {
    return null;
  }
  const normalized = normalizeAcceptanceRunInput({
    runId: row.run_id,
    runType: row.run_type,
    targetId: row.target_id,
    testerId: row.tester_id,
    deviceLabel: row.device_label,
    viewportWidth: row.viewport_width,
    checks,
    notes: row.notes,
  }, allowedTargets);
  if (!normalized) return null;
  const outcome = acceptanceRunOutcome(normalized.runType, normalized.checks);
  if (outcome !== row.outcome) return null;
  return {
    ...normalized,
    outcome,
    contentHash: row.content_hash,
    attestationVersion: row.attestation_version,
    createdAt: row.created_at,
  };
}

async function readAllRecords(db: D1Database) {
  const result = await db.prepare(`
    SELECT run_id, run_type, target_id, tester_id, device_label,
      viewport_width, checks_json, notes, outcome, content_hash,
      attestation_version, created_at
    FROM acceptance_run_records
    ORDER BY created_at DESC, run_id ASC
    LIMIT 200
  `).all<StoredAcceptanceRun>();
  return result.results.flatMap((row) => {
    const record = storedToRecord(row);
    return record ? [record] : [];
  });
}

async function readStoredRun(db: D1Database, runId: string) {
  return db.prepare(`
    SELECT run_id, run_type, target_id, tester_id, device_label,
      viewport_width, checks_json, notes, outcome, content_hash,
      attestation_version, created_at
    FROM acceptance_run_records
    WHERE run_id = ?
    LIMIT 1
  `).bind(runId).first<StoredAcceptanceRun>();
}

async function sha256(value: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(digest)]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

export async function GET(request: Request) {
  const unauthorized = await rejectUnauthorizedQaRequest(request);
  if (unauthorized) return unauthorized;
  try {
    const db = getD1();
    await ensureQaLedgerSchema(db);
    return Response.json(responseBody(await readAllRecords(db)));
  } catch {
    return Response.json({ error: "project_acceptance_ledger_unavailable" }, { status: 503 });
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
    let payload: {
      run?: unknown;
      attestation?: { confirmed?: unknown; version?: unknown };
    };
    try {
      payload = JSON.parse(rawBody) as typeof payload;
    } catch {
      return Response.json({ error: "invalid_json" }, { status: 400 });
    }
    if (
      payload.attestation?.confirmed !== true
      || payload.attestation.version !== ACCEPTANCE_ATTESTATION_VERSION
    ) {
      return Response.json({ error: "human_acceptance_attestation_required" }, { status: 412 });
    }
    const run = normalizeAcceptanceRunInput(payload.run, allowedTargets);
    if (!run) {
      return Response.json({ error: "invalid_acceptance_run" }, { status: 400 });
    }

    const db = getD1();
    await ensureQaLedgerSchema(db);
    const runJson = JSON.stringify(run);
    const contentHash = await sha256(runJson);
    const existing = await readStoredRun(db, run.runId);
    if (existing) {
      if (existing.content_hash !== contentHash) {
        return Response.json({ error: "run_id_conflict" }, { status: 409 });
      }
      return Response.json(responseBody(await readAllRecords(db), true));
    }
    const count = await db.prepare("SELECT COUNT(*) AS count FROM acceptance_run_records")
      .first<{ count: number }>();
    if ((count?.count ?? 0) >= ACCEPTANCE_LEDGER_MAXIMUM) {
      return Response.json({ error: "acceptance_ledger_full" }, { status: 409 });
    }
    const createdAt = new Date().toISOString();
    const outcome = acceptanceRunOutcome(run.runType, run.checks);
    await db.prepare(`
      INSERT OR IGNORE INTO acceptance_run_records
        (run_id, run_type, target_id, tester_id, device_label, viewport_width,
          checks_json, notes, outcome, content_hash, attestation_version, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).bind(
      run.runId,
      run.runType,
      run.targetId,
      run.testerId,
      run.deviceLabel,
      run.viewportWidth,
      JSON.stringify(run.checks),
      run.notes,
      outcome,
      contentHash,
      ACCEPTANCE_ATTESTATION_VERSION,
      createdAt,
    ).run();
    const stored = await readStoredRun(db, run.runId);
    if (!stored) {
      return Response.json({ error: "acceptance_record_not_saved" }, { status: 503 });
    }
    if (stored.content_hash !== contentHash) {
      return Response.json({ error: "run_id_conflict" }, { status: 409 });
    }
    return Response.json(responseBody(await readAllRecords(db), false), { status: 201 });
  } catch {
    return Response.json({ error: "project_acceptance_ledger_unavailable" }, { status: 503 });
  }
}
