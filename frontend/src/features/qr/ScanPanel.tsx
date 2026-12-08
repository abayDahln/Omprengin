import { useEffect, useState, type FormEvent } from "react";
import { Alert } from "../../components/ui/Alert";
import { Button } from "../../components/ui/Button";
import { Field, inputClass } from "../../components/ui/Field";
import { Spinner } from "../../components/ui/Spinner";
import { ApiError, errorMessage } from "../../lib/http";
import { REQUEST_TYPE_LABELS } from "../../lib/labels";
import type { StaffMember, Student } from "../../lib/types";
import { useAuth } from "../auth/auth-context";
import { listStudents } from "../classes/api";
import { createRequest } from "../requests/api";
import { listStaff } from "../staff/api";
import { QrScanner } from "./QrScanner";

type Mode = "student" | "staff";

const STUDENT_LIMIT = 50;
const SEARCH_DEBOUNCE_MS = 300;

export function ScanPanel() {
  const { session } = useAuth();
  const userId = session?.user.id ?? 0;

  const [mode, setMode] = useState<Mode>("student");
  const [students, setStudents] = useState<Student[]>([]);
  const [studentStatus, setStudentStatus] = useState<"loading" | "ready" | "error">("loading");
  const [studentError, setStudentError] = useState<string | null>(null);
  const [otherStaff, setOtherStaff] = useState<StaffMember[]>([]);
  const [peopleStatus, setPeopleStatus] = useState<"loading" | "ready" | "error">("loading");
  const [peopleError, setPeopleError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [token, setToken] = useState("");
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [requesterId, setRequesterId] = useState<number | "">("");
  const [quantity, setQuantity] = useState("1");
  const [showScanner, setShowScanner] = useState(false);
  const [scanNotice, setScanNotice] = useState<string | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    listStaff(controller.signal)
      .then((staffList) => {
        if (controller.signal.aborted) return;
        setOtherStaff(staffList.filter((member) => member.id !== userId));
        setPeopleStatus("ready");
      })
      .catch((caught) => {
        if (controller.signal.aborted) return;
        setPeopleError(errorMessage(caught));
        setPeopleStatus("error");
      });
    return () => controller.abort();
  }, [userId, reloadKey]);

  // Search runs on the server so a large school never downloads every student to the phone.
  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedQuery(query.trim()), SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    if (mode !== "student") return;
    const controller = new AbortController();
    listStudents({ q: debouncedQuery || undefined, limit: STUDENT_LIMIT }, controller.signal)
      .then((page) => {
        if (controller.signal.aborted) return;
        setStudents(page.students);
        setStudentStatus("ready");
      })
      .catch((caught) => {
        if (controller.signal.aborted) return;
        setStudentError(errorMessage(caught));
        setStudentStatus("error");
      });
    return () => controller.abort();
  }, [mode, debouncedQuery, reloadKey]);

  function retryPeople() {
    setPeopleStatus("loading");
    setPeopleError(null);
    setStudentStatus("loading");
    setStudentError(null);
    setReloadKey((key) => key + 1);
  }

  function changeMode(next: Mode) {
    setMode(next);
    setRequesterId("");
    setQuantity("1");
    setQuery("");
  }

  function requestErrorMessage(caught: unknown): string {
    if (caught instanceof ApiError) {
      if (caught.status === 401) return "QR tidak valid atau sudah kedaluwarsa. Minta QR baru ke pembuatnya.";
      if (caught.status === 403) return "Penerima tidak diizinkan. Staff tidak bisa memilih dirinya sendiri.";
      if (caught.status === 404) return "Penerima atau menu untuk QR ini tidak ditemukan.";
      if (caught.status === 409) {
        return caught.message.toLowerCase().includes("already waiting")
          ? "Request untuk QR ini masih menunggu persetujuan."
          : "Request tidak bisa dikirim. Coba lagi.";
      }
    }
    return errorMessage(caught);
  }

  const selectedStudent = mode === "student" && requesterId !== ""
    ? students.find((student) => student.id === requesterId)
    : undefined;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    const tokenValue = token.trim();
    if (tokenValue.length < 20) {
      setError("Masukkan token QR yang valid (minimal 20 karakter).");
      setNotice(null);
      return;
    }
    if (requesterId === "") {
      setError(mode === "student" ? "Pilih siswa penerima." : "Pilih staff lain penerima.");
      setNotice(null);
      return;
    }

    const qty = mode === "staff" ? 1 : Number(quantity);
    if (!Number.isInteger(qty) || qty < 1) {
      setError("Jumlah harus bilangan bulat minimal 1.");
      setNotice(null);
      return;
    }
    if (selectedStudent && qty > selectedStudent.class.studentCapacity) {
      setError(`Jumlah tidak boleh melebihi kapasitas kelas (${selectedStudent.class.studentCapacity} porsi).`);
      setNotice(null);
      return;
    }

    setSubmitting(true);
    setError(null);
    setNotice(null);
    try {
      const request = await createRequest({ qr_token: tokenValue, quantity: qty, requester_id: requesterId });
      setNotice(`Request ${REQUEST_TYPE_LABELS[request.qrSession.type].toLowerCase()} untuk ${request.requester.name} terkirim. Menunggu persetujuan pembuat QR.`);
      setToken("");
      setRequesterId("");
      setQuantity("1");
      setScanNotice(null);
    } catch (caught) {
      setError(requestErrorMessage(caught));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form className="space-y-4" onSubmit={handleSubmit} noValidate>
      {error ? <Alert>{error}</Alert> : null}
      {notice ? <Alert tone="success">{notice}</Alert> : null}

      <section className="card p-5 sm:p-6">
        <h2 className="section-title">1. Pindai QR</h2>
        <p className="mt-1 text-xs leading-relaxed text-muted">Pindai QR milik staff lain, atau tempel token mentahnya.</p>

        <div className="mt-3">
          <Field label="Token QR" htmlFor="qr-token">
            <input
              id="qr-token"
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

        <div className="mt-3">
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
          <div className="mt-3">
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
        <h2 className="section-title">2. Pilih penerima</h2>

        <div className="mt-4 flex gap-1 rounded-full bg-brand-50 p-1">
          <button
            type="button"
            onClick={() => changeMode("student")}
            className={`h-10 flex-1 rounded-full text-sm font-semibold transition ${
              mode === "student" ? "bg-white text-ink shadow-sm" : "text-muted hover:text-ink"
            }`}
          >
            Siswa
          </button>
          <button
            type="button"
            onClick={() => changeMode("staff")}
            className={`h-10 flex-1 rounded-full text-sm font-semibold transition ${
              mode === "staff" ? "bg-white text-ink shadow-sm" : "text-muted hover:text-ink"
            }`}
          >
            Staff lain
          </button>
        </div>

        {mode === "student" ? (
          <div className="mt-3 space-y-3">
            <Field label="Cari siswa" htmlFor="student-search">
              <input
                id="student-search"
                type="text"
                className={inputClass}
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setRequesterId("");
                  setStudentError(null);
                }}
                placeholder="Nama, username, atau email"
                disabled={submitting}
              />
            </Field>

            {studentStatus === "loading" ? (
              <div className="flex items-center gap-2 text-sm text-muted">
                <Spinner className="size-4" />
                Mencari siswa…
              </div>
            ) : studentStatus === "error" ? (
              <div className="space-y-2">
                <Alert>{studentError ?? "Daftar siswa gagal dimuat."}</Alert>
                <Button type="button" variant="secondary" onClick={retryPeople}>Coba lagi</Button>
              </div>
            ) : (
              <>
                <Field label="Siswa penerima" htmlFor="requester-student">
                  <select
                    id="requester-student"
                    className={inputClass}
                    value={requesterId}
                    onChange={(event) => setRequesterId(event.target.value ? Number(event.target.value) : "")}
                    disabled={submitting || students.length === 0}
                  >
                    <option value="">Pilih siswa</option>
                    {students.map((student) => (
                      <option key={student.id} value={student.id}>
                        {student.name} — {student.class.name}
                      </option>
                    ))}
                  </select>
                </Field>

                {students.length === 0 ? (
                  <Alert tone="info">Tidak ada siswa yang cocok dengan pencarian.</Alert>
                ) : null}

                <Field
                  label="Jumlah porsi"
                  htmlFor="request-quantity"
                  hint={selectedStudent ? `Kapasitas kelas ${selectedStudent.class.studentCapacity} porsi.` : undefined}
                >
                  <input
                    id="request-quantity"
                    type="number"
                    min="1"
                    max={selectedStudent?.class.studentCapacity}
                    step="1"
                    inputMode="numeric"
                    className={inputClass}
                    value={quantity}
                    onChange={(event) => setQuantity(event.target.value)}
                    disabled={submitting}
                  />
                </Field>
              </>
            )}
          </div>
        ) : peopleStatus === "loading" ? (
          <div className="mt-3 flex items-center gap-2 text-sm text-muted">
            <Spinner className="size-4" />
            Memuat daftar penerima…
          </div>
        ) : peopleStatus === "error" ? (
          <div className="mt-3 space-y-2">
            <Alert>{peopleError ?? "Daftar penerima gagal dimuat."}</Alert>
            <Button type="button" variant="secondary" onClick={retryPeople}>Coba lagi</Button>
          </div>
        ) : otherStaff.length === 0 ? (
          <div className="mt-3"><Alert tone="info">Belum ada staff lain. Staff tidak bisa memilih dirinya sendiri.</Alert></div>
        ) : (
          <div className="mt-3">
            <Field label="Staff penerima" htmlFor="requester-staff" hint="Makan staff selalu 1 porsi.">
              <select
                id="requester-staff"
                className={inputClass}
                value={requesterId}
                onChange={(event) => setRequesterId(event.target.value ? Number(event.target.value) : "")}
                disabled={submitting}
              >
                <option value="">Pilih staff lain</option>
                {otherStaff.map((member) => (
                  <option key={member.id} value={member.id}>
                    {member.name} (@{member.username})
                  </option>
                ))}
              </select>
            </Field>
          </div>
        )}
      </section>

      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-white p-4">
        <Button
          type="submit"
          loading={submitting}
          disabled={mode === "student" ? studentStatus !== "ready" : peopleStatus !== "ready"}
          className="w-full sm:w-auto"
        >
          {submitting ? "Mengirim…" : "Kirim request"}
        </Button>
        <span className="text-xs leading-relaxed text-muted">
          Request masuk ke antrean staff pembuat QR, bukan ke antrean Anda.
        </span>
      </div>
    </form>
  );
}
