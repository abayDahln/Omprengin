import "dotenv/config";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { z } from "zod";

const schema = z.object({
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  DATABASE_URL: z.string().regex(/^postgres(ql)?:\/\//, "must use the postgres:// or postgresql:// protocol"),
  JWT_SECRET: z.string().min(32, "must be at least 32 characters long"),
  // Login token lifetime. A short value means users get logged out mid-day; the MVP
  // favors long-lived sessions (see JWT note in CLAUDE.md). Examples: 12h, 30d, 4w.
  JWT_EXPIRES_IN: z.string().regex(/^\d+[smhdw]$/, "must be a duration like 12h, 30d, or 4w").default("30d"),
  HOST: z.string().default("localhost"),
  PORT: z.coerce.number().int().positive().default(5000),
  CORS_ORIGIN: z.string().optional(),
  QR_SESSION_TTL_MINUTES: z.coerce.number().int().min(1).max(240).default(3),
  // Number of reverse proxies in front of the app (for correct client IPs in rate limiting).
  TRUST_PROXY: z.coerce.number().int().min(0).default(0),
  // Where uploaded files (menu images) are stored. Relative paths resolve from backend/.
  UPLOAD_DIR: z.string().min(1).default("uploads"),
  // Maximum PostgreSQL connections this process may open. Keep it below the database's
  // max_connections divided by the number of API instances.
  DATABASE_POOL_MAX: z.coerce.number().int().min(1).max(100).default(10),
  API_DOCS: z.enum(["true", "false"]).optional(),
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  const issues = parsed.error.issues.map(({ path, message }) => `  ${path.join(".")}: ${message}`).join("\n");
  throw new Error(`Invalid environment configuration:\n${issues}`);
}

const raw = parsed.data;
if (raw.NODE_ENV === "production" && /^replace-with/i.test(raw.JWT_SECRET)) {
  throw new Error("Invalid environment configuration:\n  JWT_SECRET: replace the example value with a real random secret.");
}
const backendRoot = fileURLToPath(new URL("../../", import.meta.url));

export const env = {
  ...raw,
  isProduction: raw.NODE_ENV === "production",
  corsOrigins: raw.CORS_ORIGIN?.split(",").map((value) => value.trim()).filter(Boolean) ?? [],
  uploadDir: path.resolve(backendRoot, raw.UPLOAD_DIR),
  apiDocsEnabled: raw.API_DOCS ? raw.API_DOCS === "true" : raw.NODE_ENV !== "production",
};
