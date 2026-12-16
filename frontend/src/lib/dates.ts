const JAKARTA = "Asia/Jakarta";

// Intl formatters are expensive to construct. Reusing one per format keeps long
// lists (recap, history) fast instead of building a formatter for every row.
const JAKARTA_DATE = new Intl.DateTimeFormat("en-CA", {
  timeZone: JAKARTA,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const JAKARTA_DATE_LONG = new Intl.DateTimeFormat("id-ID", {
  timeZone: JAKARTA,
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
});

const JAKARTA_DATE_MEDIUM = new Intl.DateTimeFormat("id-ID", {
  timeZone: JAKARTA,
  day: "numeric",
  month: "short",
  year: "numeric",
});

const JAKARTA_INPUT = new Intl.DateTimeFormat("en-CA", {
  timeZone: JAKARTA,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

const JAKARTA_TIME = new Intl.DateTimeFormat("id-ID", {
  timeZone: JAKARTA,
  hour: "2-digit",
  minute: "2-digit",
});

const JAKARTA_DATETIME = new Intl.DateTimeFormat("id-ID", {
  timeZone: JAKARTA,
  dateStyle: "medium",
  timeStyle: "short",
});

/** The backend treats "today" as Asia/Jakarta, so the UI must agree. */
export function jakartaToday(): string {
  // en-CA formats as YYYY-MM-DD.
  return JAKARTA_DATE.format(new Date());
}

export function formatDateLong(value: Date | string): string {
  return JAKARTA_DATE_LONG.format(typeof value === "string" ? new Date(value) : value);
}

export function formatDateMedium(value: Date | string): string {
  return JAKARTA_DATE_MEDIUM.format(typeof value === "string" ? new Date(value) : value);
}

/** Value for <input type="datetime-local"> showing an ISO instant in Jakarta time. */
export function toJakartaInput(iso: string): string {
  const parts = JAKARTA_INPUT.formatToParts(new Date(iso));
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}T${get("hour")}:${get("minute")}`;
}

/** Interprets a datetime-local value as Asia/Jakarta wall time (UTC+7, no DST). */
export function fromJakartaInput(value: string): string {
  const withSeconds = value.length === 16 ? `${value}:00` : value;
  return `${withSeconds}+07:00`;
}

export function formatTime(iso: string): string {
  return JAKARTA_TIME.format(new Date(iso));
}

export function formatDateTime(iso: string): string {
  return JAKARTA_DATETIME.format(new Date(iso));
}
