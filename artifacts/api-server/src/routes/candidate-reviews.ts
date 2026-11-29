import { Router, type IRouter } from "express";
import { getAuthenticatedUser } from "../lib/auth";
import { getDatabase } from "../lib/database";

const router: IRouter = Router();
const noStore = { "cache-control": "no-store" };
const statuses = new Set(["pending", "approved", "rejected"]);

async function ensureCandidateReviewSchema() {
  await getDatabase().query(`
    CREATE TABLE IF NOT EXISTS mancha_candidate_reviews (
      shot_id TEXT PRIMARY KEY NOT NULL,
      status TEXT NOT NULL,
      reviewed_by TEXT NOT NULL,
      reviewed_at TEXT NOT NULL
    )
  `);
}

async function reviewStatuses() {
  await ensureCandidateReviewSchema();
  const result = await getDatabase().query(
    "SELECT shot_id, status FROM mancha_candidate_reviews ORDER BY shot_id ASC",
  );
  return Object.fromEntries(result.rows.map((row) => [String(row.shot_id), String(row.status)]));
}

router.get("/candidate-reviews", async (req, res): Promise<void> => {
  const user = await getAuthenticatedUser(req);
  if (!user) {
    res.status(401).set(noStore).json({ error: "unauthorized" });
    return;
  }
  try {
    const allStatuses = await reviewStatuses();
    const visibleStatuses = user.isAdmin
      ? allStatuses
      : Object.fromEntries(Object.entries(allStatuses).filter(([, status]) => status === "approved"));
    res.set(noStore).json({ statuses: visibleStatuses });
  } catch (error) {
    req.log.error({ error }, "Unable to read candidate review statuses");
    res.status(503).set(noStore).json({ error: "candidate_reviews_unavailable" });
  }
});

router.put("/candidate-reviews/:shotId", async (req, res): Promise<void> => {
  const user = await getAuthenticatedUser(req);
  if (!user) {
    res.status(401).set(noStore).json({ error: "unauthorized" });
    return;
  }
  if (!user.isAdmin) {
    res.status(403).set(noStore).json({ error: "admin_required" });
    return;
  }

  const shotId = typeof req.params.shotId === "string" ? req.params.shotId.trim() : "";
  const status = typeof req.body?.status === "string" ? req.body.status : "";
  if (!/^[A-Za-z0-9_-]{1,160}$/.test(shotId) || !statuses.has(status)) {
    res.status(400).set(noStore).json({ error: "invalid_candidate_review" });
    return;
  }

  try {
    await ensureCandidateReviewSchema();
    const reviewedAt = new Date().toISOString();
    await getDatabase().query(`
      INSERT INTO mancha_candidate_reviews (shot_id, status, reviewed_by, reviewed_at)
      VALUES ($1, $2, $3, $4)
      ON CONFLICT (shot_id) DO UPDATE SET
        status = EXCLUDED.status,
        reviewed_by = EXCLUDED.reviewed_by,
        reviewed_at = EXCLUDED.reviewed_at
    `, [shotId, status, user.id, reviewedAt]);
    res.set(noStore).json({ statuses: await reviewStatuses() });
  } catch (error) {
    req.log.error({ error, shotId }, "Unable to save candidate review status");
    res.status(503).set(noStore).json({ error: "candidate_reviews_unavailable" });
  }
});

export default router;