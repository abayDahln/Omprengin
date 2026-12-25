import { createHash } from "node:crypto";
import { ipKeyGenerator, rateLimit } from "express-rate-limit";

const message = (text) => ({ error: text });

// Key authenticated traffic by hashed token because a whole school may share one IP.
function principalKey(req) {
  const token = req.get("authorization")?.match(/^Bearer\s+(\S+)$/i)?.[1];
  if (token) {
    const digest = createHash("sha256").update(token).digest("hex");
    return `token:${digest.slice(0, 32)}`;
  }
  return `ip:${ipKeyGenerator(req.ip ?? "")}`;
}

export const apiLimiter = rateLimit({
  windowMs: 60_000,
  limit: 600,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  keyGenerator: principalKey,
  message: message("Too many requests. Please slow down."),
});

export const registerLimiter = rateLimit({
  windowMs: 60 * 60_000,
  limit: 300,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  keyGenerator: (req) => ipKeyGenerator(req.ip ?? ""),
  message: message("Too many registrations from this network. Try again later."),
});

export const loginIpLimiter = rateLimit({
  windowMs: 15 * 60_000,
  limit: 50,
  skipSuccessfulRequests: true,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  keyGenerator: (req) => ipKeyGenerator(req.ip ?? ""),
  message: message("Too many failed login attempts from this network. Try again in 15 minutes."),
});

// Keyed by IP + identifier so one attacker cannot lock out a shared school IP.
export const loginLimiter = rateLimit({
  windowMs: 15 * 60_000,
  limit: 10,
  skipSuccessfulRequests: true,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  keyGenerator: (req) => {
    const rawIdentifier = [req.body?.identifier, req.body?.username, req.body?.email]
      .find((value) => typeof value === "string" && value.trim());
    const identifier = rawIdentifier?.trim().toLowerCase() ?? "";
    return `${ipKeyGenerator(req.ip ?? "")}|${identifier}`;
  },
  message: message("Too many failed login attempts. Try again in 15 minutes."),
});
