import { clearSession, readToken } from "./auth-storage";
import type { ErrorDetail } from "./types";

const configuredBase = import.meta.env.VITE_API_URL?.trim();
export const API_BASE = configuredBase ? configuredBase.replace(/\/+$/, "") : "/api";

/** Default cap for normal JSON calls. Uploads pass a longer timeout. */
const DEFAULT_TIMEOUT_MS = 30_000;

/** AuthProvider listens for this to drop a session the API no longer accepts. */
export const UNAUTHORIZED_EVENT = "omprengin:unauthorized";

export class ApiError extends Error {
  readonly status: number;
  readonly details?: ErrorDetail[];

  constructor(message: string, status: number, details?: ErrorDetail[]) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.details = details;
  }
}

interface RequestOptions {
  method?: "GET" | "POST" | "PATCH" | "DELETE";
  body?: unknown;
  formData?: FormData;
  auth?: boolean;
  signal?: AbortSignal;
  /** Override the default request deadline (for example, a large photo upload). */
  timeoutMs?: number;
}

interface ApiErrorBody {
  error?: string;
  details?: ErrorDetail[];
}

/**
 * A 5xx (especially 502/503/504 from a proxy) says nothing useful to a user and is
 * almost always temporary. Keep one calm message instead of leaking the status code.
 */
const SERVER_UNAVAILABLE_MESSAGE = "Layanan sedang tidak tersedia. Coba lagi nanti.";

/** Fallback wording for statuses whose response carried no message the user can act on. */
function statusMessage(status: number): string {
  if (status >= 500) return SERVER_UNAVAILABLE_MESSAGE;
  if (status === 403) return "Anda tidak memiliki izin.";
  if (status === 404) return "Data yang diminta tidak ditemukan.";
  if (status === 408) return "Koneksi bermasalah. Coba lagi.";
  if (status === 429) return "Terlalu banyak percobaan. Coba lagi nanti.";
  return "Permintaan tidak dapat diproses. Coba lagi.";
}

/**
 * Combines the caller's signal with a deadline. Without this, a request on a stalled
 * connection would hang forever and the UI would stay in its loading state.
 */
function withTimeout(external: AbortSignal | undefined, timeoutMs: number) {
  const controller = new AbortController();
  const timer = window.setTimeout(() => {
    controller.abort(new DOMException("The request timed out.", "TimeoutError"));
  }, timeoutMs);

  const forwardAbort = () => controller.abort(external?.reason);
  if (external) {
    if (external.aborted) forwardAbort();
    else external.addEventListener("abort", forwardAbort, { once: true });
  }

  return {
    signal: controller.signal,
    cleanup: () => {
      window.clearTimeout(timer);
      external?.removeEventListener("abort", forwardAbort);
    },
  };
}

/**
 * Single fetch wrapper: JSON in/out, bearer token, deadline, and one place that reacts
 * to a revoked token. The change-password endpoint also answers 401 for a wrong
 * current password, so it must not sign the user out.
 */
export async function apiFetch<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = "GET", body, formData, auth = true, signal, timeoutMs = DEFAULT_TIMEOUT_MS } = options;
  const token = auth ? readToken() : null;
  const headers: Record<string, string> = { Accept: "application/json" };

  if (token) headers.Authorization = `Bearer ${token}`;

  let payload: BodyInit | undefined;
  if (formData) {
    payload = formData;
  } else if (body !== undefined) {
    headers["Content-Type"] = "application/json";
    payload = JSON.stringify(body);
  }

  const deadline = withTimeout(signal, timeoutMs);
  try {
    const response = await fetch(`${API_BASE}${path}`, { method, headers, body: payload, signal: deadline.signal });

    if (response.status === 204) return undefined as T;

    const text = await response.text();
    let data: unknown = null;
    if (text) {
      try {
        data = JSON.parse(text);
      } catch {
        // A proxy or crash page may not be JSON; the status still drives the error.
        data = null;
      }
    }

    if (!response.ok) {
      const errorBody = (data ?? {}) as ApiErrorBody;
      if (response.status === 401 && token && path !== "/auth/change-password") {
        clearSession();
        window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
      }
      // A gateway/crash page often answers with HTML or a stack trace. Never show that
      // (or the bare status code) to the user; log it in dev so it stays debuggable.
      if (response.status >= 500) {
        if (import.meta.env.DEV) console.error(`API ${method} ${path} -> ${response.status}`, text);
        throw new ApiError(SERVER_UNAVAILABLE_MESSAGE, response.status, errorBody.details);
      }
      throw new ApiError(
        errorBody.error ?? statusMessage(response.status),
        response.status,
        errorBody.details,
      );
    }

    return data as T;
  } finally {
    deadline.cleanup();
  }
}

/** Prefixes a server-relative image path with the API origin when one is configured. */
export function assetUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  if (/^https?:\/\//i.test(path) || path.startsWith("data:")) return path;
  if (/^https?:\/\//i.test(API_BASE)) return new URL(path, new URL(API_BASE).origin).toString();
  return path;
}

export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status >= 500) return SERVER_UNAVAILABLE_MESSAGE;
    if (error.status === 429) return "Terlalu banyak percobaan. Coba lagi nanti.";
    const detail = error.details?.[0]?.message;
    return detail ? `${error.message} ${detail}` : error.message;
  }
  if (error instanceof DOMException && error.name === "AbortError") return "Permintaan dibatalkan.";
  if (error instanceof DOMException && error.name === "TimeoutError") {
    return "Koneksi bermasalah. Coba lagi.";
  }
  if (error instanceof TypeError) return "Tidak dapat terhubung. Periksa koneksi.";
  return "Terjadi kesalahan yang tidak terduga.";
}
