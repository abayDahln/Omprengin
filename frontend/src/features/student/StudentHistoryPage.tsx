import { useEffect, useState } from "react";
import { Alert } from "../../components/ui/Alert";
import { Button } from "../../components/ui/Button";
import { Field, inputClass } from "../../components/ui/Field";
import { Spinner } from "../../components/ui/Spinner";
import { formatDateLong, formatDateTime } from "../../lib/dates";
import { errorMessage } from "../../lib/http";
import { REQUEST_TYPE_LABELS } from "../../lib/labels";
import type { DistributionRequest, RequestStatus, RequestType } from "../../lib/types";
import { listMyRequests } from "../requests/api";
import { RequestStatusBadge } from "../requests/RequestStatusBadge";

type ListState = { status: "loading" | "ready" | "error"; requests: DistributionRequest[]; message?: string };

const STATUS_FILTERS: { value: RequestStatus | ""; label: string }[] = [
  { value: "", label: "Semua" },
  { value: "PENDING", label: "Menunggu" },
  { value: "APPROVED", label: "Disetujui" },
  { value: "REJECTED", label: "Ditolak" },
];

export function StudentHistoryPage() {
  const [date, setDate] = useState("");
  const [status, setStatus] = useState<RequestStatus | "">("");
  const [type, setType] = useState<RequestType | "">("");
  const [state, setState] = useState<ListState>({ status: "loading", requests: [] });
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    listMyRequests({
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

  function reload() {
    setReloadKey((key) => key + 1);
  }

  function changeFilter<T>(setter: (value: T) => void, value: T) {
    setter(value);
    setState({ status: "loading", requests: [] });
  }

  function retry() {
    setState({ status: "loading", requests: [] });
    reload();
  }

  const requests = state.requests;
  const pendingCount = requests.filter((request) => request.status === "PENDING").length;

  return (
    <div>
      <h1 className="page-title">Riwayat request</h1>
      <p className="page-subtitle">
        Semua pengajuan pengambilan dan pengembalian ompreng Anda, beserta status persetujuannya.
      </p>

      <section className="mt-5 card p-4 sm:p-5">
        <div className="flex gap-2 overflow-x-auto pb-1">
          {STATUS_FILTERS.map((filter) => (
            <button
              key={filter.value || "all"}
              type="button"
              onClick={() => changeFilter(setStatus, filter.value)}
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
          <Field label="Tanggal" htmlFor="history-date" hint="Kosongkan untuk semua tanggal.">
            <input
              id="history-date"
              type="date"
              className={inputClass}
              value={date}
              onChange={(event) => changeFilter(setDate, event.target.value)}
            />
          </Field>
          <Field label="Jenis" htmlFor="history-type">
            <select
              id="history-type"
              className={inputClass}
              value={type}
              onChange={(event) => changeFilter(setType, event.target.value as RequestType | "")}
            >
              <option value="">Semua jenis</option>
              <option value="PICKUP">Pengambilan</option>
              <option value="RETURN">Pengembalian</option>
            </select>
          </Field>
        </div>
      </section>

      <div className="mt-4 flex items-center justify-between">
        <h2 className="section-title">Daftar request</h2>
        <span className="text-xs text-muted">
          {state.status === "ready"
            ? `${requests.length} baris${pendingCount > 0 ? ` · ${pendingCount} menunggu` : ""}`
            : ""}
        </span>
      </div>

      {state.status === "loading" ? (
        <div className="card mt-3 grid place-items-center gap-2 p-10 text-sm text-muted">
          <Spinner className="size-6 text-brand-500" />
          Memuat riwayat…
        </div>
      ) : state.status === "error" ? (
        <div className="mt-3 space-y-3">
          <Alert>{state.message ?? "Riwayat gagal dimuat."}</Alert>
          <Button type="button" variant="secondary" onClick={retry}>Coba lagi</Button>
        </div>
      ) : requests.length === 0 ? (
        <div className="mt-3 rounded-3xl border border-dashed border-brand-200 bg-white/70 p-6 text-center text-sm text-muted">
          {status || type || date
            ? "Tidak ada request pada filter ini."
            : "Belum ada request. Pindai QR dari Staff Sekolah untuk mulai mengajukan."}
        </div>
      ) : (
        <ul className="mt-3 space-y-3">
          {requests.map((request) => (
            <li key={request.id} className="card p-4 sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-ink">
                    {REQUEST_TYPE_LABELS[request.qrSession.type]} · {request.quantity} porsi
                  </p>
                  <p className="text-xs text-muted">
                    {formatDateTime(request.createdAt)}
                    {request.class ? ` · ${request.class.name}` : ""}
                  </p>
                </div>
                <RequestStatusBadge status={request.status} />
              </div>

              <dl className="mt-3 grid grid-cols-2 gap-2 text-xs">
                <div>
                  <dt className="text-muted">Tanggal menu</dt>
                  <dd className="font-medium text-ink">{formatDateLong(request.qrSession.date)}</dd>
                </div>
                <div>
                  <dt className="text-muted">Jumlah</dt>
                  <dd className="font-medium text-ink">{request.quantity} porsi</dd>
                </div>
                <div>
                  <dt className="text-muted">Direview oleh</dt>
                  <dd className="font-medium text-ink">
                    {request.reviewedBy ? request.reviewedBy.name : "—"}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted">Waktu review</dt>
                  <dd className="font-medium text-ink">
                    {request.reviewedAt ? formatDateTime(request.reviewedAt) : "—"}
                  </dd>
                </div>
              </dl>

              {request.rejectionReason ? (
                <p className="mt-2 rounded-2xl border border-red-100 bg-red-50 px-3 py-2 text-xs leading-relaxed text-red-700">
                  Alasan penolakan: {request.rejectionReason}
                </p>
              ) : null}

              {request.status === "APPROVED" ? (
                <p className="mt-2 rounded-2xl border border-emerald-100 bg-emerald-50 px-3 py-2 text-xs leading-relaxed text-emerald-800">
                  {request.log
                    ? `Tercatat pada distribusi kelas: ${request.log.quantity} porsi.`
                    : "Disetujui dan menunggu tercatat pada distribusi kelas."}
                </p>
              ) : null}

              {request.status === "PENDING" ? (
                <p className="mt-2 text-xs text-muted">
                  Menunggu persetujuan staff pembuat QR.
                </p>
              ) : null}
            </li>
          ))}
        </ul>
      )}

      {state.status === "ready" && requests.length > 0 ? (
        <p className="mt-4 text-xs text-muted">
          Riwayat menampilkan maksimal 100 request terbaru. Persempit dengan filter tanggal atau status.
        </p>
      ) : null}
    </div>
  );
}
