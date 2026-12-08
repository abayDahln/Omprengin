import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { Alert } from "../../components/ui/Alert";
import { Button } from "../../components/ui/Button";
import { Field, inputClass } from "../../components/ui/Field";
import { ApiError, errorMessage } from "../../lib/http";
import { REQUEST_TYPE_LABELS } from "../../lib/labels";
import { useAuth } from "../auth/auth-context";
import { createRequest } from "../requests/api";
import { QrScanner } from "../qr/QrScanner";

export function StudentScanPage() {
  const { session } = useAuth();
  const classInfo = session?.user.class ?? null;

  const [token, setToken] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [showScanner, setShowScanner] = useState(false);
  const [scanNotice, setScanNotice] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  function requestErrorMessage(caught: unknown): string {
    if (caught instanceof ApiError) {
      if (caught.status === 401) return "QR tidak valid atau sudah kedaluwarsa. Minta QR baru ke Staff Sekolah.";
      if (caught.status === 404) return "Menu untuk QR ini belum tersedia. Coba lagi nanti.";
      if (caught.status === 409) {
        return caught.message.toLowerCase().includes("already waiting")
          ? "Request untuk QR ini masih menunggu persetujuan."
          : "Akun Anda belum terhubung ke kelas. Hubungi Staff Sekolah.";
      }
    }
    return errorMessage(caught);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    const tokenValue = token.trim();
    if (tokenValue.length < 20) {
      setError("Masukkan token QR yang valid (minimal 20 karakter).");
      setNotice(null);
      return;
    }
    const qty = Number(quantity);
    if (!Number.isInteger(qty) || qty < 1) {
      setError("Jumlah harus bilangan bulat minimal 1.");
      setNotice(null);
      return;
    }
    if (classInfo && qty > classInfo.studentCapacity) {
      setError(`Jumlah tidak boleh melebihi kapasitas kelas (${classInfo.studentCapacity} porsi).`);
      setNotice(null);
      return;
    }

    setSubmitting(true);
    setError(null);
    setNotice(null);
    try {
      const request = await createRequest({ qr_token: tokenValue, quantity: qty });
      setNotice(`Request ${REQUEST_TYPE_LABELS[request.qrSession.type].toLowerCase()} ${qty} porsi terkirim. Menunggu persetujuan staff pembuat QR.`);
      setToken("");
      setQuantity("1");
      setScanNotice(null);
    } catch (caught) {
      setError(requestErrorMessage(caught));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div>
      <header>
        <h1 className="page-title">Scan QR</h1>
        <p className="page-subtitle">QR dari Staff Sekolah menentukan pengambilan atau pengembalian ompreng.</p>
      </header>

      <div className={classInfo ? "mt-5 rounded-2xl border border-brand-100 bg-brand-50 p-4 sm:p-5" : "card mt-5 p-4 sm:p-5"}>
        {classInfo ? (
          <p className="text-sm text-brand-800">
            <span className="font-semibold text-brand-900">{classInfo.name}</span> · kapasitas {classInfo.studentCapacity} porsi
          </p>
        ) : (
          <Alert>Akun Anda belum terhubung ke kelas. Hubungi Staff Sekolah.</Alert>
        )}
      </div>

      <form className="mt-4 space-y-4" onSubmit={handleSubmit} noValidate>
        {error ? <Alert>{error}</Alert> : null}
        {notice ? (
          <div className="space-y-2">
            <Alert tone="success">{notice}</Alert>
            <Link to="/siswa/riwayat" className="link-more">
              Lihat riwayat request
              <span aria-hidden="true">→</span>
            </Link>
          </div>
        ) : null}

        <section className="card p-5 sm:p-6">
          <h2 className="section-title">1. Pindai QR</h2>
          <p className="mt-1 text-xs leading-relaxed text-muted">Pindai QR dari Staff Sekolah, atau tempel token mentahnya.</p>

          <div className="mt-4">
            <Field label="Token QR" htmlFor="student-qr-token">
              <input
                id="student-qr-token"
                type="text"
                className={inputClass}
                value={token}
                onChange={(event) => setToken(event.target.value)}
                placeholder="Tempel token dari QR"
                autoCapitalize="none"
                spellCheck={false}
                disabled={submitting}
              />
            </Field>
          </div>

          {scanNotice ? <div className="mt-3"><Alert tone="success">{scanNotice}</Alert></div> : null}

          <div className="mt-4">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setShowScanner((current) => !current)}
              disabled={submitting}
            >
              {showScanner ? "Sembunyikan kamera" : "Scan dengan kamera"}
            </Button>
          </div>

          {showScanner ? (
            <div className="mt-4">
              <QrScanner
                onDecode={(text) => {
                  setToken(text.trim());
                  setScanNotice("QR berhasil dipindai.");
                  setError(null);
                }}
              />
            </div>
          ) : null}
        </section>

        <section className="card p-5 sm:p-6">
          <h2 className="section-title">2. Jumlah porsi</h2>
          <div className="mt-4">
            <Field
              label="Jumlah"
              htmlFor="student-quantity"
              hint={classInfo ? `Maksimal ${classInfo.studentCapacity} porsi sesuai kapasitas kelas.` : undefined}
            >
              <input
                id="student-quantity"
                type="number"
                min="1"
                max={classInfo?.studentCapacity}
                step="1"
                inputMode="numeric"
                className={inputClass}
                value={quantity}
                onChange={(event) => setQuantity(event.target.value)}
                disabled={submitting}
              />
            </Field>
          </div>
          <p className="mt-3 text-xs leading-relaxed text-muted">
            Request dikirim ke staff pembuat QR. Anda hanya bisa mengajukan untuk diri sendiri.
          </p>
        </section>

        <Button type="submit" loading={submitting} disabled={!classInfo} className="w-full">
          {submitting ? "Mengirim…" : "Kirim request"}
        </Button>
      </form>
    </div>
  );
}
