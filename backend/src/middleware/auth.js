import jwt from "jsonwebtoken";
import { prisma } from "../config/database.js";
import { env } from "../config/env.js";
import { AppError, asyncRoute } from "../utils/errors.js";

const JWT_OPTIONS = { issuer: "omprengin-api", audience: "omprengin-app" };

export function issueToken(user) {
  return jwt.sign({ role: user.role, tokenVersion: user.tokenVersion ?? 0 }, env.JWT_SECRET, {
    ...JWT_OPTIONS,
    algorithm: "HS256",
    subject: String(user.id),
    expiresIn: env.JWT_EXPIRES_IN,
  });
}

export const requireAuth = asyncRoute(async (req, _res, next) => {
  const token = req.get("authorization")?.match(/^Bearer\s+(\S+)$/i)?.[1];
  if (!token) throw new AppError(401, "An authentication token is required.");

  let claims;
  try {
    claims = jwt.verify(token, env.JWT_SECRET, { ...JWT_OPTIONS, algorithms: ["HS256"] });
  } catch {
    throw new AppError(401, "The authentication token is invalid or expired.");
  }

  const userId = Number(claims.sub);
  if (!Number.isSafeInteger(userId) || userId <= 0) throw new AppError(401, "The authentication token is invalid or expired.");

  // Re-read the user so deleted accounts, role changes, and revoked tokens take effect immediately.
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, name: true, username: true, email: true, role: true, classId: true, tokenVersion: true },
  });
  if (!user) throw new AppError(401, "The user account was not found.");
  if (!Number.isSafeInteger(claims.tokenVersion) || claims.tokenVersion !== user.tokenVersion) {
    throw new AppError(401, "The authentication token has been revoked.");
  }
  const { tokenVersion: _tokenVersion, ...safeUser } = user;
  req.user = safeUser;
  next();
});

export function requireRole(...roles) {
  return (req, _res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return next(new AppError(403, "You do not have permission to perform this action."));
    }
    next();
  };
}
