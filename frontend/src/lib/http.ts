import { clearSession, readToken } from "./auth-storage";
import type { ErrorDetail } from "./types";

const configuredBase = import.meta.env.VITE_API_URL?.trim();
export const API_BASE = configuredBase ? configuredBase.replace(/\/+$/, "") : "/api";

const DEFAULT_TIMEOUT_MS = 30_000;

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
  timeoutMs?: number;
}

interface ApiErrorBody {
  error?: string;
  details?: ErrorDetail[];
}

const SERVER_UNAVAILABLE_MESSAGE = "Layanan sedang tidak tersedia. Coba lagi nanti.";

function statusMessage(status: number): string {
  if (status >= 500) return SERVER_UNAVAILABLE_MESSAGE;
  if (status === 403) return "Anda tidak memiliki izin.";
  if (status === 404) return "Data yang diminta tidak ditemukan.";
  if (status === 408) return "Koneksi bermasalah. Coba lagi.";
  if (status === 429) return "Terlalu banyak percobaan. Coba lagi nanti.";
  return "Permintaan tidak dapat diproses. Coba lagi.";
}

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
        data = null;
      }
    }

    if (!response.ok) {
      const errorBody = (data ?? {}) as ApiErrorBody;
      if (response.status === 401 && token && path !== "/auth/change-password") {
        clearSession();
        window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
      }

      if (response.status >= 500) {        if (import.meta.env.DEV) console.error(`API ${method} ${path} -> ${response.status}`, text);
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

export function assetUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  if (/^https?:\/\//i.test(path)) return path;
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
