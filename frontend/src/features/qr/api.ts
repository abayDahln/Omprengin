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

export interface QrOwner {
  id: number;
  name: string;
  username: string;
  role: string;
}

export interface QrValidation {
  owner: QrOwner | null;
}

export async function validateQrToken(token: string): Promise<QrValidation> {
  const data = await apiFetch<{ valid: boolean; owner?: QrOwner | null }>("/qr/validate", {
    method: "POST",
    body: { token },
  });
  return { owner: data.owner ?? null };
}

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
