import { AppError } from "./errors.js";

const JAKARTA_DATE = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Jakarta",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

export function jakartaToday() {
  // [uiux-override] temporary hook for UI screenshot capture; removed after use.
  if (process.env.UIUX_FAKE_TODAY) return process.env.UIUX_FAKE_TODAY;
  return JAKARTA_DATE.format(new Date());
}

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

export function jakartaStartOfDay(value) {
  return new Date(`${value}T00:00:00.000+07:00`);
}
