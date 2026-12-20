import { ApiError, apiFetch, errorMessage } from "../../lib/http";
import type { QrSessionInfo } from "../../lib/types";
import { TRANSACTIONS_CLOSED_MESSAGE, isTransactionsClosedError } from "../menu/transaction-window";

export async function generateQr(): Promise<QrSessionInfo> {
  const { session } = await apiFetch<{ session: QrSessionInfo }>("/qr/generate", {
    method: "POST",
    body: {},
  });
  return session;
}

/** Confirms a token exists and is still usable, without consuming it. */
export async function validateQrToken(token: string): Promise<void> {
  await apiFetch("/qr/validate", { method: "POST", body: { token } });
}

/** Friendly text for a rejected QR token at scan time. */
export function qrTokenErrorMessage(error: unknown): string {
  if (isTransactionsClosedError(error)) return TRANSACTIONS_CLOSED_MESSAGE;
  if (error instanceof ApiError) {
    const message = error.message.toLowerCase();
    if (message.includes("already been used")) return "QR ini sudah pernah dipakai. Minta QR baru.";
    if (message.includes("expired")) return "QR sudah kedaluwarsa. Minta QR baru.";
    if (error.status === 400) return "Token QR tidak ditemukan. Periksa lagi.";
  }
  return errorMessage(error);
}
