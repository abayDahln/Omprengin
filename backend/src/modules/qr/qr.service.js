import { createHash } from "node:crypto";
import { AppError } from "../../utils/errors.js";

/** Resolves a raw QR token by hash and optionally rejects expired sessions. */
export async function resolveActiveQrSession(client, rawToken, options = {}) {
  const checkExpiry = options.checkExpiry !== false;
  const tokenHash = createHash("sha256").update(rawToken).digest("hex");
  const session = await client.qrSession.findFirst({
    where: { qrToken: tokenHash },
    select: { id: true, date: true, generatedBy: true, expiresAt: true },
  });
  if (!session) throw new AppError(400, "The QR session is invalid.");
  if (checkExpiry && session.expiresAt <= new Date()) throw new AppError(400, "The QR session has expired.");
  return session;
}
