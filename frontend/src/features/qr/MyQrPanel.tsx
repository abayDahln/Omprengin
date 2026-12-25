import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { QrCode } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { jakartaToday } from "../../lib/dates";
import { errorMessage } from "../../lib/http";
import type { QrSessionInfo } from "../../lib/types";
import { useAuth } from "../auth/auth-context";
import { TRANSACTIONS_CLOSED_MESSAGE, isTransactionsClosedError } from "../menu/transaction-window";
import { generateQr } from "./api";

function storageKey(userId: number, date: string): string {
  return `omprengin.qr.${userId}.${date}`;
}

function readStored(userId: number): QrSessionInfo | null {
  const date = jakartaToday();
  const key = storageKey(userId, date);
  const raw = sessionStorage.getItem(key);
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as QrSessionInfo;
    const expiresAt = new Date(value.expiresAt).getTime();
    if (!value.token || value.date !== date || !Number.isFinite(expiresAt) || expiresAt <= Date.now()) {
      sessionStorage.removeItem(key);
      return null;
    }
    return value;
  } catch {
    sessionStorage.removeItem(key);
    return null;
  }
}

export function MyQrPanel() {
  const { session: auth } = useAuth();
  const userId = auth?.user.id ?? 0;
  const [session, setSession] = useState<QrSessionInfo | null>(() => readStored(userId));
  const [qr, setQr] = useState<{ token: string; url: string } | null>(null);
  const [expired, setExpired] = useState(() => Boolean(session) && new Date(session!.expiresAt).getTime() <= Date.now());
  const [generating, setGenerating] = useState(false);

  useEffect(() => {
    if (!session) {
      setExpired(false);
      return;
    }
    const expiresAt = new Date(session.expiresAt).getTime();
    const remaining = expiresAt - Date.now();
    if (remaining <= 0) {
      setExpired(true);
      return;
    }
    setExpired(false);
    const timer = window.setTimeout(() => setExpired(true), remaining);
    return () => window.clearTimeout(timer);
  }, [session]);

  useEffect(() => {
    if (!expired || generating) return;
    void handleGenerate(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [expired]);

  useEffect(() => {
    if (!session) return;
    let active = true;
    QRCode.toDataURL(session.token, { width: 640, margin: 1, errorCorrectionLevel: "M" })
      .then((url) => {
        if (active) setQr({ token: session.token, url });
      })
      .catch(() => {
        if (active) toast.error("QR gagal dibuat. Coba buat ulang.");
      });
    return () => {
      active = false;
    };
  }, [session]);

  async function handleGenerate(silent = false) {
    if (generating) return;
    setGenerating(true);
    try {
      const created = await generateQr();
      const stored: QrSessionInfo = { ...created, date: jakartaToday() };
      sessionStorage.setItem(storageKey(userId, stored.date), JSON.stringify(stored));
      setSession(stored);
      if (!silent) toast.success("QR dibuat.");
    } catch (caught) {
      const message = isTransactionsClosedError(caught) ? TRANSACTIONS_CLOSED_MESSAGE : errorMessage(caught);
      if (!silent) toast.error(message);
    } finally {
      setGenerating(false);
    }
  }

  const qrUrl = session && qr?.token === session.token ? qr.url : null;

  return (
    <Card>
      <CardHeader className="px-4 py-3">
        <CardTitle className="text-base">QR MBG</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 px-4 pb-4">
        {session ? (
          <>
            <div className="mx-auto w-fit rounded-xl border bg-muted p-2">
              <div className="relative rounded-lg bg-background p-2">
                {qrUrl ? (
                  <img
                    src={qrUrl}
                    alt="QR MBG"
                    className={`size-60 max-w-full sm:size-64 ${expired ? "opacity-25" : ""}`}
                  />
                ) : (
                  <Skeleton className="size-60 max-w-full rounded-md sm:size-64" />
                )}
                {expired ? (
                  <span className="absolute inset-0 grid place-items-center px-4 text-center text-sm font-medium">
                    Membuat QR baru…
                  </span>
                ) : null}
              </div>
            </div>

            <div className="mx-auto w-fit max-w-full rounded-lg border border-outline-variant/70 bg-muted px-5 py-2 text-center">
              <code className="text-xl font-semibold tracking-[0.3em]">
                {session.token}
              </code>
            </div>
          </>
        ) : (
          <div className="grid place-items-center gap-2 rounded-lg border border-dashed py-6 text-center">
            <QrCode className="size-8 text-muted-foreground" />
            <p className="max-w-xs text-sm text-muted-foreground">Belum ada QR hari ini.</p>
          </div>
        )}

        <div className="flex flex-col items-center gap-2 pt-1">
          <Button type="button" onClick={() => void handleGenerate()} loading={generating} className="h-11 w-fit min-w-52 max-w-full rounded-lg px-6">
            {generating ? "Membuat QR…" : session ? "Buat ulang QR" : "Buat QR"}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
