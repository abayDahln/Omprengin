import { createHash } from "node:crypto";
import { AppError } from "../../utils/errors.js";

/**
 * Resolves a raw token to its active (unused, unexpired) QR session using the given
 * Prisma client or transaction. Throws 400 when the token is unknown, expired, or used.
 */
export async function resolveActiveQrSession(client, rawToken) {
  const tokenHash = createHash("sha256").update(rawToken).digest("hex");
  const session = await client.qrSession.findFirst({
    where: { qrToken: tokenHash, usedAt: null },
    select: { id: true, date: true, generatedBy: true, expiresAt: true },
  });
  if (!session) {
    const used = await client.qrSession.findFirst({ where: { qrToken: tokenHash }, select: { id: true } });
    throw new AppError(400, used ? "This QR token has already been used." : "The QR session is invalid.");
  }
  if (session.expiresAt <= new Date()) throw new AppError(400, "The QR session has expired.");
  return session;
}
