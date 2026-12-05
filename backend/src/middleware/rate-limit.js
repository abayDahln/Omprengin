import { ipKeyGenerator, rateLimit } from "express-rate-limit";

const message = (text) => ({ error: text });

/** Broad limit for the whole API: protects a small server from floods. */
export const apiLimiter = rateLimit({
  windowMs: 60_000,
  limit: 300,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: message("Too many requests. Please slow down."),
});

/**
 * Login brute-force protection. Keyed by IP + email so one attacker cannot lock out
 * a whole school that shares a single NAT/Wi-Fi IP. Successful logins are not counted.
 */
export const loginLimiter = rateLimit({
  windowMs: 15 * 60_000,
  limit: 10,
  skipSuccessfulRequests: true,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  keyGenerator: (req) => {
    const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
    return `${ipKeyGenerator(req.ip ?? "")}|${email}`;
  },
  message: message("Too many failed login attempts. Try again in 15 minutes."),
});

/** Registration is per IP; generous because a whole class may register from one school network. */
export const registerLimiter = rateLimit({
  windowMs: 60 * 60_000,
  limit: 100,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: message("Too many registrations from this network. Try again later."),
});
