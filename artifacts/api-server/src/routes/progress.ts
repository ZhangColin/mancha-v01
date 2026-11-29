import { Router, type IRouter, type Request, type Response } from "express";
import { getAuthenticatedUser } from "../lib/auth";
import { getDatabase } from "../lib/database";

const router: IRouter = Router();
const noStore = { "cache-control": "no-store" };

type GameEvent = {
  id: string;
  name: string;
  at: string;
  episodeId: string;
  shotId: string;
  puzzleId: string;
  level: number;
  round: number;
  data: Record<string, unknown>;
};

function getPool() {
  return getDatabase();
}

async function ensureProgressSchema() {
  await getPool().query(`
    CREATE TABLE IF NOT EXISTS mancha_user_progress (
      user_id TEXT PRIMARY KEY NOT NULL,
      progress_json TEXT NOT NULL,
      version INTEGER NOT NULL DEFAULT 1,
      client_updated_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS mancha_user_events (
      user_id TEXT NOT NULL,
      event_id TEXT NOT NULL,
      event_json TEXT NOT NULL,
      event_at TEXT NOT NULL,
      created_at TEXT NOT NULL,
      PRIMARY KEY (user_id, event_id)
    );
    CREATE INDEX IF NOT EXISTS idx_mancha_user_events_user_event_at
      ON mancha_user_events (user_id, event_at);
  `);
}

async function userId(req: Request, res: Response) {
  const auth = await getAuthenticatedUser(req);
  if (!auth?.id) {
    res.status(401).set(noStore).json({ error: "Unauthorized" });
    return null;
  }
  return auth.id;
}

function asProgress(value: unknown) {
  return value && typeof value === "object" && !Array.isArray(value) ? value : null;
}

function asEvents(value: unknown): GameEvent[] {
  if (!Array.isArray(value)) return [];
  return value.filter((event): event is GameEvent => {
    if (!event || typeof event !== "object") return false;
    const candidate = event as Partial<GameEvent>;
    return (
      typeof candidate.id === "string" &&
      typeof candidate.name === "string" &&
      typeof candidate.at === "string"
    );
  });
}

async function readCloudProgress(id: string) {
  await ensureProgressSchema();
  const database = getPool();
  const progressResult = await database.query(
    `SELECT progress_json, version, updated_at
       FROM mancha_user_progress
      WHERE user_id = $1`,
    [id],
  );
  const eventResult = await database.query(
    `SELECT event_json
       FROM mancha_user_events
      WHERE user_id = $1
      ORDER BY event_at ASC, event_id ASC`,
    [id],
  );
  const progressRow = progressResult.rows[0] as
    | { progress_json: string; version: number; updated_at: string }
    | undefined;
  return {
    progress: progressRow ? JSON.parse(progressRow.progress_json) : null,
    events: eventResult.rows.map((row) => JSON.parse(String(row.event_json))),
    version: progressRow?.version ?? 0,
    updatedAt: progressRow?.updated_at ?? null,
  };
}

async function saveCloudProgress(
  id: string,
  progress: Record<string, unknown>,
  clientUpdatedAt: string,
  events: GameEvent[],
) {
  await ensureProgressSchema();
  const database = getPool();
  const updatedAt = new Date().toISOString();
  const client = await database.connect();
  try {
    await client.query("BEGIN");
    await client.query(
      `INSERT INTO mancha_user_progress
        (user_id, progress_json, version, client_updated_at, updated_at)
       VALUES ($1, $2, 1, $3, $4)
       ON CONFLICT (user_id) DO UPDATE SET
         progress_json = EXCLUDED.progress_json,
         version = mancha_user_progress.version + 1,
         client_updated_at = EXCLUDED.client_updated_at,
         updated_at = EXCLUDED.updated_at`,
      [id, JSON.stringify(progress), clientUpdatedAt, updatedAt],
    );
    for (const event of events) {
      await client.query(
        `INSERT INTO mancha_user_events
          (user_id, event_id, event_json, event_at, created_at)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (user_id, event_id) DO NOTHING`,
        [id, event.id, JSON.stringify(event), event.at, updatedAt],
      );
    }
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
  return readCloudProgress(id);
}

router.get("/progress", async (req, res) => {
  const id = await userId(req, res);
  if (!id) return;
  try {
    res.set(noStore).json(await readCloudProgress(id));
  } catch (error) {
    req.log.error({ error }, "Unable to read user progress");
    res.status(503).set(noStore).json({ error: "progress_unavailable" });
  }
});

router.put("/progress", async (req, res) => {
  const id = await userId(req, res);
  if (!id) return;
  const progress = asProgress(req.body?.progress) as Record<string, unknown> | null;
  const clientUpdatedAt =
    typeof req.body?.clientUpdatedAt === "string"
      ? req.body.clientUpdatedAt
      : new Date().toISOString();
  if (!progress) {
    res.status(400).set(noStore).json({ error: "invalid_progress" });
    return;
  }
  try {
    res
      .set(noStore)
      .json(await saveCloudProgress(id, progress, clientUpdatedAt, asEvents(req.body?.events)));
  } catch (error) {
    req.log.error({ error }, "Unable to save user progress");
    res.status(503).set(noStore).json({ error: "progress_unavailable" });
  }
});

router.post("/progress/events", async (req, res) => {
  const id = await userId(req, res);
  if (!id) return;
  const events = asEvents(req.body?.events);
  if (!events.length && req.body?.events !== undefined) {
    res.status(400).set(noStore).json({ error: "invalid_events" });
    return;
  }
  try {
    const current = await readCloudProgress(id);
    const progress = current.progress ?? {};
    res
      .set(noStore)
      .json(await saveCloudProgress(id, progress, new Date().toISOString(), events));
  } catch (error) {
    req.log.error({ error }, "Unable to save user events");
    res.status(503).set(noStore).json({ error: "progress_unavailable" });
  }
});

export default router;