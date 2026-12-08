import multer from "multer";
import { ZodError } from "zod";
import { AppError } from "../utils/errors.js";

const PRISMA_ERRORS = {
  P2000: [400, "A value is too long for its field."],
  P2002: [409, "A record with this unique value already exists."],
  P2003: [400, "A related record is invalid or does not exist."],
  P2011: [400, "A required value is missing."],
  P2023: [400, "An identifier in the request is invalid."],
  P2025: [404, "The requested record does not exist."],
  P2034: [409, "The data changed concurrently. Please retry the request."],
};

export function notFound(_req, _res, next) {
  next(new AppError(404, "Endpoint not found."));
}

export function errorHandler(error, _req, res, _next) {
  // body-parser errors carry internal messages; answer with a stable, client-safe one.
  if (error.type === "entity.parse.failed") {
    return res.status(400).json({ error: "Request body must be valid JSON." });
  }
  if (error.type === "entity.too.large") {
    return res.status(413).json({ error: "Request body is too large." });
  }

  if (error instanceof ZodError) {
    return res.status(400).json({
      error: "Request data is invalid.",
      details: error.issues.map(({ path, message }) => ({ path: path.join("."), message })),
    });
  }

  if (error instanceof multer.MulterError) {
    const tooLarge = error.code === "LIMIT_FILE_SIZE";
    return res.status(tooLarge ? 413 : 400).json({
      error: tooLarge ? "The image must be 5 MB or smaller." : `Invalid upload: ${error.message}.`,
    });
  }

  const prismaError = PRISMA_ERRORS[error.code];
  if (prismaError) return res.status(prismaError[0]).json({ error: prismaError[1] });

  // AppError, or an http-errors style error from Express/body-parser.
  const rawStatus = error instanceof AppError ? error.status : (error.status ?? error.statusCode ?? 500);
  const status = Number.isInteger(rawStatus) && rawStatus >= 400 && rawStatus <= 599 ? rawStatus : 500;
  const expose = error instanceof AppError || (status < 500 && error.expose);
  if (status >= 500) console.error(error);
  if (status === 401) res.set("WWW-Authenticate", "Bearer");

  res.status(status).json({
    error: expose ? error.message : status >= 500 ? "An unexpected server error occurred." : "The request could not be processed.",
    ...(error instanceof AppError && error.details ? { details: error.details } : {}),
  });
}
