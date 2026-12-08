import { apiFetch } from "../../lib/http";
import type { QrSessionInfo, RequestType } from "../../lib/types";

export async function generateQr(type: RequestType): Promise<QrSessionInfo> {
  const { session } = await apiFetch<{ session: QrSessionInfo }>("/qr/generate", {
    method: "POST",
    body: { type },
  });
  return session;
}
