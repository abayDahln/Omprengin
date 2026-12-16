import { apiFetch } from "../../lib/http";
import type { QrSessionInfo } from "../../lib/types";

export async function generateQr(): Promise<QrSessionInfo> {
  const { session } = await apiFetch<{ session: QrSessionInfo }>("/qr/generate", {
    method: "POST",
    body: {},
  });
  return session;
}
