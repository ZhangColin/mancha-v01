import { randomUUID } from "node:crypto";
import { Router, type IRouter } from "express";
import {
  clearSessionCookie,
  createSession,
  getAuthenticatedUser,
  hashPassword,
  normalizeEmail,
  setSessionCookie,
  validPassword,
  verifyPassword,
  deleteSession,
  isAdminEmail,
} from "../lib/auth";
import { getDatabase } from "../lib/database";

const router: IRouter = Router();
const noStore = { "cache-control": "no-store" };

function credentials(body: unknown) {
  if (!body || typeof body !== "object") return null;
  const candidate = body as { email?: unknown; password?: unknown };
  const email = normalizeEmail(candidate.email);
  if (!email || !validPassword(candidate.password)) return null;
  return { email, password: candidate.password };
}

function userResponse(id: string, email: string) {
  return { user: { id, email, isAdmin: isAdminEmail(email) } };
}

router.post("/auth/register", async (req, res): Promise<void> => {
  const input = credentials(req.body);
  if (!input) {
    res.status(400).set(noStore).json({
      error: "invalid_credentials",
      message: "请输入有效邮箱和 8–128 位密码。",
    });
    return;
  }

  const database = getDatabase();
  const client = await database.connect();
  try {
    await client.query("BEGIN");
    const userId = `local_${randomUUID()}`;
    const now = new Date().toISOString();
    await client.query(
      `INSERT INTO local_auth_users (id, email, password_hash, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $4)`,
      [userId, input.email, hashPassword(input.password), now],
    );
    const token = await createSession(client, userId);
    await client.query("COMMIT");
    setSessionCookie(res, token);
    res.status(201).set(noStore).json(userResponse(userId, input.email));
  } catch (error: unknown) {
    await client.query("ROLLBACK");
    if (error && typeof error === "object" && "code" in error && error.code === "23505") {
      res.status(409).set(noStore).json({
        error: "email_in_use",
        message: "这个邮箱已经注册过，请直接登录。",
      });
      return;
    }
    req.log.error({ error }, "Unable to register local account");
    res.status(503).set(noStore).json({ error: "auth_unavailable" });
  } finally {
    client.release();
  }
});

router.post("/auth/login", async (req, res): Promise<void> => {
  const input = credentials(req.body);
  if (!input) {
    res.status(400).set(noStore).json({
      error: "invalid_credentials",
      message: "请输入有效邮箱和 8–128 位密码。",
    });
    return;
  }

  const database = getDatabase();
  const result = await database.query(
    "SELECT id, email, password_hash FROM local_auth_users WHERE email = $1",
    [input.email],
  );
  const row = result.rows[0] as
    | { id: string; email: string; password_hash: string }
    | undefined;
  if (!row || !verifyPasswordSafe(input.password, row.password_hash)) {
    res.status(401).set(noStore).json({
      error: "invalid_login",
      message: "邮箱或密码不正确。",
    });
    return;
  }

  const client = await database.connect();
  try {
    await client.query("BEGIN");
    const token = await createSession(client, row.id);
    await client.query("COMMIT");
    setSessionCookie(res, token);
    res.set(noStore).json(userResponse(row.id, row.email));
  } catch (error) {
    await client.query("ROLLBACK");
    req.log.error({ error }, "Unable to create local session");
    res.status(503).set(noStore).json({ error: "auth_unavailable" });
  } finally {
    client.release();
  }
});

function verifyPasswordSafe(password: string, storedHash: string) {
  try {
    return verifyPassword(password, storedHash);
  } catch {
    return false;
  }
}

router.get("/auth/me", async (req, res): Promise<void> => {
  const user = await getAuthenticatedUser(req);
  if (!user) {
    res.status(401).set(noStore).json({ error: "unauthorized" });
    return;
  }
  res.set(noStore).json({ user });
});

router.post("/auth/logout", async (req, res): Promise<void> => {
  try {
    await deleteSession(req);
  } catch (error) {
    req.log.warn({ error }, "Unable to delete local session");
  }
  clearSessionCookie(res);
  res.status(204).set(noStore).send();
});

export default router;