import type { Session, User } from "./types";

const TOKEN_KEY = "omprengin.token";
const USER_KEY = "omprengin.user";

export function readToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function saveSession(session: Session): void {
  localStorage.setItem(TOKEN_KEY, session.token);
  localStorage.setItem(USER_KEY, JSON.stringify(session.user));
}

export function saveUser(user: User): void {
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function clearSession(): void {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

/**
 * Restores the stored session, dropping it when the JWT has expired or the
 * stored payload is unusable. The token stays in localStorage for the MVP; see
 * the frontend README for the trade-off.
 */
export function readSession(): Session | null {
  const token = readToken();
  const rawUser = localStorage.getItem(USER_KEY);
  if (!token || !rawUser) return null;

  try {
    const user = JSON.parse(rawUser) as User;
    if (!isUser(user) || isExpired(token)) {
      clearSession();
      return null;
    }
    return { token, user };
  } catch {
    clearSession();
    return null;
  }
}

function isUser(value: unknown): value is User {
  if (!value || typeof value !== "object") return false;
  const user = value as Partial<User>;
  return typeof user.id === "number"
    && typeof user.username === "string"
    && (user.role === "ADMIN_DAPUR" || user.role === "STAFF_SEKOLAH" || user.role === "SISWA");
}

/** Reads the JWT exp claim; an unreadable token counts as expired. */
function isExpired(token: string): boolean {
  const payload = token.split(".")[1];
  if (!payload) return true;

  try {
    const normalized = payload.replace(/-/g, "+").replace(/_/g, "/");
    const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, "=");
    const claims = JSON.parse(atob(padded)) as { exp?: number };
    if (typeof claims.exp !== "number") return true;
    return claims.exp * 1000 <= Date.now();
  } catch {
    return true;
  }
}
