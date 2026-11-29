import { ensureQaLedgerSchema, getD1 } from "../../../db";
import { rejectUnauthorizedQaRequest } from "../../qa-auth-server";
import {
  PLAYTEST_ATTESTATION_VERSION,
  PLAYTEST_LEDGER_MAXIMUM,
  PLAYTEST_LEDGER_SCHEMA_VERSION,
  type PlaytestLedgerRecord,
} from "../../playtest-ledger-contract";
import {
  normalizePlaytestBundle,
  playtestSessionId,
  type PlaytestLike,
} from "../../playtest-records";

type StoredPlaytestRecord = {
  session_id: string;
  bundle_json: string;
  content_hash: string;
  attestation_version: typeof PLAYTEST_ATTESTATION_VERSION;
  imported_at: string;
};

function responseBody(
  records: PlaytestLedgerRecord[],
  importSummary?: {
    accepted: number;
    duplicates: number;
    conflicts: number;
    invalid: number;
    overflow: number;
  },
) {
  return {
    schemaVersion: PLAYTEST_LEDGER_SCHEMA_VERSION,
    persistence: "project_d1" as const,
    identity: "anonymous_session_without_account" as const,
    maximumRecords: PLAYTEST_LEDGER_MAXIMUM,
    attestationRequired: true as const,
    records,
    ...(importSummary ? { importSummary } : {}),
  };
}

function storedToRecord(row: StoredPlaytestRecord): PlaytestLedgerRecord | null {
  const bundle = normalizePlaytestBundle(JSON.parse(row.bundle_json));
  if (!bundle || playtestSessionId(bundle) !== row.session_id) return null;
  return {
    sessionId: row.session_id,
    bundle,
    contentHash: row.content_hash,
    attestationVersion: row.attestation_version,
    importedAt: row.imported_at,
  };
}

async function readAllRecords(db: D1Database) {
  const result = await db.prepare(`
    SELECT session_id, bundle_json, content_hash, attestation_version, imported_at
    FROM playtest_records
    ORDER BY imported_at ASC, session_id ASC
    LIMIT 10
  `).all<StoredPlaytestRecord>();
  return result.results.flatMap((row) => {
    const record = storedToRecord(row);
    return record ? [record] : [];
  });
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
    return Response.json({ error: "project_playtest_ledger_unavailable" }, { status: 503 });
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
    if (rawBody.length > 4_000_000) {
      return Response.json({ error: "payload_too_large" }, { status: 413 });
    }
    let payload: {
      bundles?: unknown;
      attestation?: { confirmed?: unknown; version?: unknown };
    };
    try {
      payload = JSON.parse(rawBody) as typeof payload;
    } catch {
      return Response.json({ error: "invalid_json" }, { status: 400 });
    }
    if (
      payload.attestation?.confirmed !== true
      || payload.attestation.version !== PLAYTEST_ATTESTATION_VERSION
    ) {
      return Response.json({ error: "human_playtest_attestation_required" }, { status: 412 });
    }
    if (!Array.isArray(payload.bundles) || payload.bundles.length === 0) {
      return Response.json({ error: "bundles_required" }, { status: 400 });
    }

    const db = getD1();
    await ensureQaLedgerSchema(db);
    const existingRecords = await readAllRecords(db);
    const existingBySession = new Map(existingRecords.map((record) => [record.sessionId, record]));
    const incomingSessions = new Set<string>();
    const pending: {
      sessionId: string;
      bundle: PlaytestLike;
      bundleJson: string;
      contentHash: string;
      importedAt: string;
    }[] = [];
    const summary = { accepted: 0, duplicates: 0, conflicts: 0, invalid: 0, overflow: 0 };
    if (payload.bundles.length > 20) summary.overflow += payload.bundles.length - 20;

    for (const rawBundle of payload.bundles.slice(0, 20)) {
      const bundle = normalizePlaytestBundle(rawBundle);
      const sessionId = bundle ? playtestSessionId(bundle) : "";
      if (!bundle || !sessionId) {
        summary.invalid += 1;
        continue;
      }
      const bundleJson = JSON.stringify(bundle);
      const contentHash = await sha256(bundleJson);
      if (incomingSessions.has(sessionId)) {
        summary.duplicates += 1;
        continue;
      }
      incomingSessions.add(sessionId);
      const existing = existingBySession.get(sessionId);
      if (existing) {
        if (existing.contentHash === contentHash) summary.duplicates += 1;
        else summary.conflicts += 1;
        continue;
      }
      if (existingRecords.length + pending.length >= PLAYTEST_LEDGER_MAXIMUM) {
        summary.overflow += 1;
        continue;
      }
      pending.push({
        sessionId,
        bundle,
        bundleJson,
        contentHash,
        importedAt: new Date().toISOString(),
      });
    }

    if (pending.length > 0) {
      await db.batch(pending.map((record) => db.prepare(`
        INSERT OR IGNORE INTO playtest_records
          (session_id, bundle_json, content_hash, attestation_version, imported_at)
        SELECT ?, ?, ?, ?, ?
        WHERE (SELECT COUNT(*) FROM playtest_records) < 10
      `).bind(
        record.sessionId,
        record.bundleJson,
        record.contentHash,
        PLAYTEST_ATTESTATION_VERSION,
        record.importedAt,
      )));
    }

    const records = await readAllRecords(db);
    const finalBySession = new Map(records.map((record) => [record.sessionId, record]));
    for (const candidate of pending) {
      const stored = finalBySession.get(candidate.sessionId);
      if (stored?.contentHash === candidate.contentHash) summary.accepted += 1;
      else if (stored) summary.conflicts += 1;
      else summary.overflow += 1;
    }
    return Response.json(responseBody(records, summary), {
      status: summary.accepted > 0 ? 201 : 200,
    });
  } catch {
    return Response.json({ error: "project_playtest_ledger_unavailable" }, { status: 503 });
  }
}
