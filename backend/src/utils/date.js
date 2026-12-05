import { AppError } from "./errors.js";

const JAKARTA_DATE = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Jakarta",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** Today's date in Asia/Jakarta as YYYY-MM-DD. */
export function jakartaToday() {
  return JAKARTA_DATE.format(new Date());
}

/** Parses YYYY-MM-DD into a UTC-midnight Date, which is how Prisma stores @db.Date values. */
export function parseDateOnly(value, field = "date") {
  const parsed = typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)
    ? new Date(`${value}T00:00:00.000Z`)
    : null;

  if (!parsed || Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) {
    throw new AppError(400, `${field} must use the YYYY-MM-DD format.`);
  }
  return parsed;
}

export function todayDate() {
  return parseDateOnly(jakartaToday());
}

/** The instant a YYYY-MM-DD day starts in Asia/Jakarta (UTC+7, no DST). */
export function jakartaStartOfDay(value) {
  return new Date(`${value}T00:00:00.000+07:00`);
}
