import { createHash, randomInt } from "node:crypto";
import { Router } from "express";
import { prisma } from "../../config/database.js";
import { env } from "../../config/env.js";
import { requireAuth, requireRole } from "../../middleware/auth.js";
import { AppError, asyncRoute } from "../../utils/errors.js";
import { todayDate } from "../../utils/date.js";

const router = Router();

// Uppercase letters without I/O: staff read this aloud, and 24^6 keeps collisions rare.
const TOKEN_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ";
const TOKEN_LENGTH = 6;

function randomToken() {
  let token = "";
  for (let index = 0; index < TOKEN_LENGTH; index += 1) {
    token += TOKEN_ALPHABET[randomInt(0, TOKEN_ALPHABET.length)];
  }
  return token;
}

router.post("/generate", requireAuth, requireRole("STAFF_SEKOLAH"), asyncRoute(async (req, res) => {
  const date = todayDate();
  const now = new Date();
  const expiresAt = new Date(now.getTime() + env.QR_SESSION_TTL_MINUTES * 60_000);
  // Each staff member has one active QR per day.
  const lockKey = `${req.user.id}:${date.toISOString().slice(0, 10)}`;

  const result = await prisma.$transaction(async (tx) => {
    // Serialize generation for this staff+date so concurrent requests cannot both
    // expire the old token and create two active ones.
    await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${lockKey})::bigint)::text AS locked`;
    await tx.qrSession.updateMany({
      where: { generatedBy: req.user.id, date, usedAt: null, expiresAt: { gt: now } },
      data: { expiresAt: now },
    });

    // A short random token can collide with an active one; retry a few times.
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const plainToken = randomToken();
      const qrToken = createHash("sha256").update(plainToken).digest("hex");
      try {
        const session = await tx.qrSession.create({
          data: { generatedBy: req.user.id, date, qrToken, expiresAt },
          select: { id: true, generatedBy: true, date: true, expiresAt: true },
        });
        return { session, plainToken };
      } catch (error) {
        if (error.code === "P2002") continue;
        throw error;
      }
    }
    throw new AppError(500, "Could not generate a unique QR token. Try again.");
  });

  // The raw token is returned only here; the database keeps its SHA-256 hash.
  res.set("Cache-Control", "no-store");
  res.status(201).json({ session: { ...result.session, token: result.plainToken } });
}));

export default router;
