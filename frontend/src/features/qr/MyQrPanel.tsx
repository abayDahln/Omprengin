import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Alert } from "../../components/ui/Alert";
import { Button } from "../../components/ui/Button";
import { Spinner } from "../../components/ui/Spinner";
import { formatTime, jakartaToday } from "../../lib/dates";
import { errorMessage } from "../../lib/http";
import { REQUEST_TYPE_LABELS } from "../../lib/labels";
import type { QrSessionInfo, RequestType } from "../../lib/types";
import { useAuth } from "../auth/auth-context";
import { generateQr } from "./api";

function storageKey(userId: number, type: RequestType, date: string): string {
  return `omprengin.qr.${userId}.${type}.${date}`;
}

/** Restores only a token for today that has not expired yet. */
function readStored(userId: number, type: RequestType): QrSessionInfo | null {
  const date = jakartaToday();
  const key = storageKey(userId, type, date);
  const raw = sessionStorage.getItem(key);
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as QrSessionInfo;
    if (!value.token || value.date !== date || new Date(value.expiresAt).getTime() <= Date.now()) {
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
  const [type, setType] = useState<RequestType>("PICKUP");
  const [sessions, setSessions] = useState<Record<RequestType, QrSessionInfo | null>>(() => ({
    PICKUP: readStored(userId, "PICKUP"),
    RETURN: readStored(userId, "RETURN"),
  }));
  const [qr, setQr] = useState<{ token: string; url: string } | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const session = sessions[type];
  const label = REQUEST_TYPE_LABELS[type];

  // Only tick while a QR exists; an idle panel does not need a re-render every second.
  useEffect(() => {
    if (!session) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [session]);

  useEffect(() => {
    if (!session) return;
    let active = true;
    QRCode.toDataURL(session.token, { width: 640, margin: 1, errorCorrectionLevel: "M" })
      .then((url) => {
        if (active) setQr({ token: session.token, url });
      })
      .catch(() => {
        if (active) setError("QR gagal dibuat. Coba buat ulang.");
      });
    return () => {
      active = false;
    };
  }, [session]);

  async function handleGenerate() {
    if (generating) return;
    setGenerating(true);
    setError(null);
    setNotice(null);
    setCopied(false);
    try {
      const created = await generateQr(type);
      const stored: QrSessionInfo = { ...created, date: jakartaToday() };
      sessionStorage.setItem(storageKey(userId, type, stored.date), JSON.stringify(stored));
      setSessions((current) => ({ ...current, [type]: stored }));
      setNow(Date.now());
      setNotice(`QR ${label.toLowerCase()} dibuat. Tunjukkan ke siswa atau staff lain.`);
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setGenerating(false);
    }
  }

  async function copyToken() {
    if (!session) return;
    try {
      await navigator.clipboard.writeText(session.token);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      setError("Gagal menyalin token. Salin teks token secara manual.");
    }
  }

  function changeType(next: RequestType) {
    setType(next);
    setError(null);
    setNotice(null);
    setCopied(false);
  }

  const remaining = session ? new Date(session.expiresAt).getTime() - now : 0;
  const expired = Boolean(session) && remaining <= 0;
  const totalSeconds = Math.max(0, Math.ceil(remaining / 1000));
  const countdown = `${String(Math.floor(totalSeconds / 60)).padStart(2, "0")}:${String(totalSeconds % 60).padStart(2, "0")}`;
  const qrUrl = session && qr?.token === session.token ? qr.url : null;

  return (
    <div>
      <div className="flex gap-1 rounded-full bg-brand-50 p-1">
        {(Object.keys(REQUEST_TYPE_LABELS) as RequestType[]).map((option) => (
          <button
            key={option}
            type="button"
            onClick={() => changeType(option)}
            className={`h-10 flex-1 rounded-full text-sm font-semibold transition ${
              type === option ? "bg-white text-ink shadow-sm" : "text-muted hover:text-ink"
            }`}
          >
            {REQUEST_TYPE_LABELS[option]}
          </button>
        ))}
      </div>

      {error ? <div className="mt-3"><Alert>{error}</Alert></div> : null}
      {notice ? <div className="mt-3"><Alert tone="success">{notice}</Alert></div> : null}

      <section className="card mt-4 p-5 sm:p-6">
        <div className="flex items-center justify-between gap-2">
          <h2 className="section-title">QR {label.toLowerCase()}</h2>
          {session ? (
            <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ${
              expired ? "bg-red-50 text-red-700 ring-red-100" : "bg-emerald-50 text-emerald-800 ring-emerald-100"
            }`}>
              {expired ? "Kedaluwarsa" : "Aktif"}
            </span>
          ) : null}
        </div>

        {session ? (
          <div className="mt-4 flex flex-col items-center">
            <div className="rounded-3xl bg-cream p-4">
              <div className="relative rounded-2xl bg-white p-3 ring-1 ring-line">
                {qrUrl ? (
                  <img
                    src={qrUrl}
                    alt={`QR ${label}`}
                    className={`size-64 max-w-full ${expired ? "opacity-25" : ""}`}
                  />
                ) : (
                  <div className="grid size-64 max-w-full place-items-center">
                    <Spinner className="size-6 text-brand-500" />
                  </div>
                )}
                {expired ? (
                  <span className="absolute inset-0 grid place-items-center text-sm font-semibold text-ink">
                    Kedaluwarsa
                  </span>
                ) : null}
              </div>
            </div>

            <p className={`mt-4 text-lg font-bold tabular-nums ${expired ? "text-red-600" : "text-brand-600"}`}>
              {expired ? "QR sudah kedaluwarsa" : `Berlaku ${countdown}`}
            </p>
            <p className="text-xs text-muted">Sampai {formatTime(session.expiresAt)} WIB</p>

            <div className="mt-4 w-full rounded-2xl border border-line bg-cream p-3.5">
              <p className="text-xs font-semibold uppercase tracking-[0.08em] text-muted">Token mentah</p>
              <code className="mt-1 block break-all text-xs leading-relaxed text-ink">{session.token}</code>
              <button
                type="button"
                onClick={() => void copyToken()}
                className="mt-2.5 inline-flex h-9 items-center rounded-full bg-white px-3 text-xs font-semibold text-brand-700 ring-1 ring-line transition hover:bg-brand-50"
              >
                {copied ? "Tersalin" : "Salin token"}
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-4 rounded-2xl border border-dashed border-brand-200 p-8 text-center text-sm text-muted">
            Belum ada QR {label.toLowerCase()} untuk hari ini. Buat QR lalu tunjukkan ke siswa atau staff lain.
          </div>
        )}

        <div className="mt-5 space-y-2">
          <Button type="button" onClick={() => void handleGenerate()} loading={generating} className="w-full">
            {generating ? "Membuat QR…" : session ? "Buat ulang QR" : "Buat QR"}
          </Button>
          <p className="text-center text-xs leading-relaxed text-muted">
            Membuat QR baru otomatis membatalkan QR {label.toLowerCase()} sebelumnya milik Anda.
          </p>
        </div>
      </section>

      <p className="mt-4 text-xs leading-relaxed text-muted">
        QR ini milik Anda. Staff tidak bisa memakai QR sendiri untuk makan; minta staff lain membuat QR.
      </p>
    </div>
  );
}
