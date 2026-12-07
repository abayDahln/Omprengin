import cors from "cors";
import express from "express";
import helmet from "helmet";
import { readFileSync } from "node:fs";
import swaggerUi from "swagger-ui-express";
import { parse as parseYaml } from "yaml";
import { env } from "./config/env.js";
import authRoutes from "./modules/auth/auth.routes.js";
import classRoutes from "./modules/class/class.routes.js";
import menuRoutes from "./modules/menu/menu.routes.js";
import qrRoutes from "./modules/qr/qr.routes.js";
import distributionRoutes from "./modules/distribution/distribution.routes.js";
import requestRoutes from "./modules/request/request.routes.js";
import studentRoutes from "./modules/student/student.routes.js";
import { errorHandler, notFound } from "./middleware/error-handler.js";
import { apiLimiter } from "./middleware/rate-limit.js";

export const app = express();

app.disable("x-powered-by");
// Needed behind Nginx/Cloudflare/etc. so req.ip (used by rate limiting) is the real client IP.
app.set("trust proxy", env.TRUST_PROXY);
app.use(helmet());
app.use(cors({ origin: env.corsOrigins.length ? env.corsOrigins : false }));
app.use(express.json({ limit: "100kb" }));

// Uploaded menu images. Names are random and never reused, so they can be cached forever.
// CORP cross-origin lets the PWA on another origin (e.g. Vite on :5173) display them.
app.use("/uploads", helmet.crossOriginResourcePolicy({ policy: "cross-origin" }), express.static(env.uploadDir, {
  immutable: true,
  maxAge: "365d",
  index: false,
  dotfiles: "ignore",
  fallthrough: true,
}));

app.get("/api/health", (_req, res) => res.json({ status: "ok" }));

if (env.apiDocsEnabled) {
  const openApiDocument = parseYaml(readFileSync(new URL("./docs/openapi.yaml", import.meta.url), "utf8"));
  app.get("/swagger/openapi.json", (_req, res) => res.json(openApiDocument));
  // Swagger UI uses inline scripts, so relax CSP only on the docs path.
  app.use("/swagger", helmet({ contentSecurityPolicy: false }), swaggerUi.serve, swaggerUi.setup(openApiDocument, {
    explorer: true,
    swaggerOptions: { persistAuthorization: true },
  }));
}

app.use("/api", apiLimiter);
app.use("/api/auth", authRoutes);
app.use("/api/classes", classRoutes);
app.use("/api/menus", menuRoutes);
app.use("/api/qr", qrRoutes);
app.use("/api/distribution-requests", requestRoutes);
app.use("/api/distributions", distributionRoutes);
app.use("/api/students", studentRoutes);
app.use(notFound);
app.use(errorHandler);
