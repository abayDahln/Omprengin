import { useEffect, useState } from "react";
import { Alert } from "../../components/ui/Alert";
import { Button } from "../../components/ui/Button";
import { Field, inputClass } from "../../components/ui/Field";
import { Spinner } from "../../components/ui/Spinner";
import { formatDateTime, jakartaToday } from "../../lib/dates";
import { ApiError, errorMessage } from "../../lib/http";
import { REQUEST_STATUS_LABELS, REQUEST_TYPE_LABELS } from "../../lib/labels";
import type { DistributionRequest, RequestStatus, RequestType } from "../../lib/types";
import { approveRequest, listStaffRequests, rejectRequest } from "./api";
import { RequestStatusBadge } from "./RequestStatusBadge";

type ListState = { status: "loading" | "ready" | "error"; requests: DistributionRequest[]; message?: string };

const STATUS_FILTERS: { value: RequestStatus | ""; label: string }[] = [
  { value: "", label: "Semua" },
  { value: "PENDING", label: "Menunggu" },
  { value: "APPROVED", label: "Disetujui" },
  { value: "REJECTED", label: "Ditolak" },
];

function translateActionError(caught: unknown): string {
  if (!(caught instanceof ApiError)) return errorMessage(caught);
  if (caught.status === 403) return "Hanya staff pembuat QR yang bisa mereview request ini.";
  if (caught.status === 404) return "Request tidak ditemukan.";
  if (caught.status === 409) {
    const message = caught.message.toLowerCase();
    if (message.includes("daily mbg total")) return "Total MBG harian sudah tercapai.";
    if (message.includes("capacity")) return "Melebihi kapasitas kelas.";
    if (message.includes("return quantity")) return "Jumlah pengembalian melebihi jumlah yang diambil.";
    if (message.includes("pickups are closed")) return "Pengambilan sudah ditutup karena pengembalian dimulai.";
    if (message.includes("no pickup to return")) return "Belum ada pengambilan untuk penerima ini.";
    if (message.includes("already been reviewed")) return "Request sudah direview.";
    return `Request tidak bisa diproses. ${caught.message}`;
  }
  return errorMessage(caught);
}

export function StaffRequestsPage() {
  const [date, setDate] = useState(() => jakartaToday());
  const [status, setStatus] = useState<RequestStatus | "">("PENDING");
  const [type, setType] = useState<RequestType | "">("");
  const [state, setState] = useState<ListState>({ status: "loading", requests: [] });
  const [reloadKey, setReloadKey] = useState(0);
  const [actionId, setActionId] = useState<number | null>(null);
  const [rejectingId, setRejectingId] = useState<number | null>(null);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    listStaffRequests({
      date: date || undefined,
      status: status || undefined,
      type: type || undefined,
      limit: 100,
    }, controller.signal)
      .then((requests) => {
        if (!controller.signal.aborted) setState({ status: "ready", requests });
      })
      .catch((caught) => {
        if (!controller.signal.aborted) setState({ status: "error", requests: [], message: errorMessage(caught) });
      });
    return () => controller.abort();
  }, [date, status, type, reloadKey]);

  function refresh() {
    setReloadKey((key) => key + 1);
  }

  function changeStatus(next: RequestStatus | "") {
    setStatus(next);
    setState({ status: "loading", requests: [] });
    setError(null);
    setNotice(null);
  }

  function changeType(next: RequestType | "") {
    setType(next);
    setState({ status: "loading", requests: [] });
    setError(null);
    setNotice(null);
  }

  function changeDate(next: string) {
    setDate(next);
    setState({ status: "loading", requests: [] });
    setError(null);
    setNotice(null);
  }

  function retry() {
    setState({ status: "loading", requests: [] });
    refresh();
  }

  async function handleApprove(id: number) {
    setActionId(id);
    setError(null);
    setNotice(null);
    try {
      await approveRequest(id);
      setNotice("Request disetujui.");
      refresh();
    } catch (caught) {
      setError(translateActionError(caught));
    } finally {
      setActionId(null);
    }
  }

  async function handleReject(id: number) {
    const trimmed = reason.trim();
    if (!trimmed) {
      setError("Isi alasan penolakan.");
      return;
    }
    setActionId(id);
    setError(null);
    setNotice(null);
    try {
      await rejectRequest(id, trimmed);
      setNotice("Request ditolak.");
      setRejectingId(null);
      setReason("");
      refresh();
    } catch (caught) {
      setError(translateActionError(caught));
    } finally {
      setActionId(null);
    }
  }

  const requests = state.requests;

  return (
    <div>
      <h1 className="page-title">Antrean request</h1>
      <p className="page-subtitle">
        Hanya request dari QR milik Anda yang muncul di sini. Request tetap ada meski QR sudah kedaluwarsa.
      </p>

      <section className="mt-5 card p-4 sm:p-5">
        <div className="flex gap-2 overflow-x-auto pb-1">
          {STATUS_FILTERS.map((filter) => (
            <button
              key={filter.value || "all"}
              type="button"
              onClick={() => changeStatus(filter.value)}
              className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                status === filter.value
                  ? "bg-brand-500 text-white"
                  : "bg-brand-50 text-muted hover:bg-brand-100"
              }`}
            >
              {filter.label}
            </button>
          ))}
        </div>

        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <Field label="Tanggal" htmlFor="request-date" hint="Kosongkan untuk semua tanggal.">
            <input
              id="request-date"
              type="date"
              className={inputClass}
              value={date}
              onChange={(event) => changeDate(event.target.value)}
            />
          </Field>
          <Field label="Jenis" htmlFor="request-type">
            <select
              id="request-type"
              className={inputClass}
              value={type}
              onChange={(event) => changeType(event.target.value as RequestType | "")}
            >
              <option value="">Semua jenis</option>
              <option value="PICKUP">Pengambilan</option>
              <option value="RETURN">Pengembalian</option>
            </select>
          </Field>
        </div>
      </section>

      {error ? <div className="mt-4"><Alert>{error}</Alert></div> : null}
      {notice ? <div className="mt-4"><Alert tone="success">{notice}</Alert></div> : null}

      <div className="mt-4 flex items-center justify-between">
        <h2 className="section-title">Daftar request</h2>
        <span className="text-xs text-muted">{state.status === "ready" ? `${requests.length} baris` : ""}</span>
      </div>

      {state.status === "loading" ? (
        <div className="card mt-3 grid place-items-center gap-2 p-10 text-sm text-muted">
          <Spinner className="size-6 text-brand-500" />
          Memuat request…
        </div>
      ) : state.status === "error" ? (
        <div className="mt-3 space-y-3">
          <Alert>{state.message ?? "Request gagal dimuat."}</Alert>
          <Button type="button" variant="secondary" onClick={retry}>Coba lagi</Button>
        </div>
      ) : requests.length === 0 ? (
        <div className="mt-3 rounded-3xl border border-dashed border-brand-200 bg-white/70 p-6 text-center text-sm text-muted">
          Tidak ada request {status ? REQUEST_STATUS_LABELS[status].toLowerCase() : ""} pada filter ini.
        </div>
      ) : (
        <ul className="mt-3 space-y-3">
          {requests.map((request) => {
            const busy = actionId === request.id;
            const rejecting = rejectingId === request.id;
            return (
              <li key={request.id} className="card p-4 sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-ink">{request.requester.name}</p>
                    <p className="text-xs text-muted">
                      {request.class?.name ?? "Makan staff"} · @{request.requester.username}
                    </p>
                  </div>
                  <RequestStatusBadge status={request.status} />
                </div>

                <dl className="mt-3 grid grid-cols-2 gap-2 text-xs">
                  <div>
                    <dt className="text-muted">Jenis</dt>
                    <dd className="font-medium text-ink">{REQUEST_TYPE_LABELS[request.qrSession.type]}</dd>
                  </div>
                  <div>
                    <dt className="text-muted">Jumlah</dt>
                    <dd className="font-medium text-ink">{request.quantity} porsi</dd>
                  </div>
                  <div>
                    <dt className="text-muted">Dipindai oleh</dt>
                    <dd className="font-medium text-ink">{request.scannedBy.name}</dd>
                  </div>
                  <div>
                    <dt className="text-muted">Waktu</dt>
                    <dd className="font-medium text-ink">{formatDateTime(request.createdAt)}</dd>
                  </div>
                </dl>

                {request.rejectionReason ? (
                  <p className="mt-2 rounded-2xl border border-red-100 bg-red-50 px-3 py-2 text-xs leading-relaxed text-red-700">
                    Alasan: {request.rejectionReason}
                  </p>
                ) : null}

                {request.status === "PENDING" ? (
                  <>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <Button
                        type="button"
                        onClick={() => void handleApprove(request.id)}
                        loading={busy && !rejecting}
                        disabled={actionId !== null && !busy}
                      >
                        Setujui
                      </Button>
                      <Button
                        type="button"
                        variant="danger"
                        onClick={() => {
                          setRejectingId(request.id);
                          setReason("");
                          setError(null);
                        }}
                        disabled={actionId !== null}
                      >
                        Tolak
                      </Button>
                    </div>

                    {rejecting ? (
                      <div className="mt-3 space-y-2 rounded-2xl border border-line bg-cream p-3">
                        <Field label="Alasan penolakan" htmlFor={`reject-reason-${request.id}`}>
                          <textarea
                            id={`reject-reason-${request.id}`}
                            rows={2}
                            maxLength={500}
                            className={`${inputClass} h-auto py-2`}
                            value={reason}
                            onChange={(event) => setReason(event.target.value)}
                            placeholder="mis. jumlah melebihi kapasitas kelas"
                            disabled={busy}
                          />
                        </Field>
                        <div className="flex flex-wrap gap-2">
                          <Button
                            type="button"
                            variant="danger"
                            onClick={() => void handleReject(request.id)}
                            loading={busy}
                            disabled={!reason.trim()}
                          >
                            Kirim penolakan
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            onClick={() => {
                              setRejectingId(null);
                              setReason("");
                            }}
                            disabled={busy}
                          >
                            Batal
                          </Button>
                        </div>
                      </div>
                    ) : null}
                  </>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
