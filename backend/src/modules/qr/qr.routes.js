import { randomBytes, createHash } from "node:crypto";
import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../config/database.js";
import { env } from "../../config/env.js";
import { requireAuth, requireRole } from "../../middleware/auth.js";
import { asyncRoute } from "../../utils/errors.js";
import { todayDate } from "../../utils/date.js";

const router = Router();
const generateSchema = z.object({ type: z.enum(["PICKUP", "RETURN"]) });

router.post("/generate", requireAuth, requireRole("STAFF_SEKOLAH"), asyncRoute(async (req, res) => {
  const { type } = generateSchema.parse(req.body);
  const plainToken = randomBytes(32).toString("base64url");
  const tokenHash = createHash("sha256").update(plainToken).digest("hex");
  const date = todayDate();
  // Each staff member has their own active QR session per date and type.
  const lockKey = `${req.user.id}:${date.toISOString().slice(0, 10)}:${type}`;

  const session = await prisma.$transaction(async (tx) => {
    // Serialize generation for this staff+date+type so concurrent requests cannot both
    // expire the old session and create two active ones.
    // Cast the void return value to text so Prisma's pg adapter can deserialize it.
    await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${lockKey})::bigint)::text AS locked`;
    const now = new Date();
    const expiresAt = new Date(now.getTime() + env.QR_SESSION_TTL_MINUTES * 60_000);
    await tx.qrSession.updateMany({
      where: { generatedBy: req.user.id, date, type, expiresAt: { gt: now } },
      data: { expiresAt: now },
    });
    return tx.qrSession.create({
      data: { generatedBy: req.user.id, date, type, qrToken: tokenHash, expiresAt },
      select: { id: true, generatedBy: true, date: true, type: true, expiresAt: true },
    });
  });

  // The raw token is returned only here; the database keeps its SHA-256 hash.
  res.set("Cache-Control", "no-store");
  res.status(201).json({ session: { ...session, token: plainToken } });
}));

export default router;
