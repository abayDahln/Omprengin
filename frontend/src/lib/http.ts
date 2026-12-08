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
      throw new ApiError(
        errorBody.error ?? `Permintaan gagal (HTTP ${response.status}).`,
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
    if (error.status === 429) return "Terlalu banyak percobaan. Coba lagi beberapa saat lagi.";
    const detail = error.details?.[0]?.message;
    return detail ? `${error.message} ${detail}` : error.message;
  }
  if (error instanceof DOMException && error.name === "AbortError") return "Permintaan dibatalkan.";
  if (error instanceof DOMException && error.name === "TimeoutError") {
    return "Koneksi terlalu lama. Periksa jaringan lalu coba lagi.";
  }
  if (error instanceof TypeError) return "Tidak dapat terhubung ke server. Periksa koneksi Anda.";
  return "Terjadi kesalahan yang tidak terduga.";
}
