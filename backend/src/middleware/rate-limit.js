import { createHash } from "node:crypto";
import { ipKeyGenerator, rateLimit } from "express-rate-limit";

const message = (text) => ({ error: text });

/**
 * Buckets authenticated traffic per token, not per IP. A whole school can share one
 * NAT/Wi-Fi IP, and per-IP limits would throttle hundreds of legitimate students at
 * once. The token is hashed so the raw credential never sits in the limiter store.
 */
function principalKey(req) {
  const token = req.get("authorization")?.match(/^Bearer\s+(\S+)$/i)?.[1];
  if (token) {
    const digest = createHash("sha256").update(token).digest("hex");
    return `token:${digest.slice(0, 32)}`;
  }
  return `ip:${ipKeyGenerator(req.ip ?? "")}`;
}

/** Broad limit for the whole API: protects a small server from floods. */
export const apiLimiter = rateLimit({
  windowMs: 60_000,
  limit: 600,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  keyGenerator: principalKey,
  message: message("Too many requests. Please slow down."),
});

/**
 * Public student registration is per IP. It is generous enough for a whole class
 * registering from one school network, while still stopping bulk account creation.
 */
export const registerLimiter = rateLimit({
  windowMs: 60 * 60_000,
  limit: 300,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  keyGenerator: (req) => ipKeyGenerator(req.ip ?? ""),
  message: message("Too many registrations from this network. Try again later."),
});

/**
 * Per-IP login cap. Stops credential stuffing that rotates emails from one host,
 * while staying high enough for a school that shares one NAT/Wi-Fi IP.
 * Successful logins are not counted.
 */
export const loginIpLimiter = rateLimit({
  windowMs: 15 * 60_000,
  limit: 50,
  skipSuccessfulRequests: true,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  keyGenerator: (req) => ipKeyGenerator(req.ip ?? ""),
  message: message("Too many failed login attempts from this network. Try again in 15 minutes."),
});

/**
 * Login brute-force protection. Keyed by IP + username/email so one attacker cannot
 * lock out a whole school that shares a single NAT/Wi-Fi IP. Successful logins are not counted.
 */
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
