import { useEffect, useState } from "react";
import { PageHeader } from "../../components/PageHeader";
import { ErrorState, LoadingState } from "../../components/feedback";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatDateLong, formatDateTime } from "../../lib/dates";
import { errorMessage } from "../../lib/http";
import { REQUEST_TYPE_LABELS } from "../../lib/labels";
import type { DistributionRequest, RequestStatus } from "../../lib/types";
import { listMyRequests } from "../requests/api";
import { RequestStatusBadge } from "../requests/RequestStatusBadge";

type ListState = { status: "loading" | "ready" | "error"; requests: DistributionRequest[]; message?: string };

const STATUS_FILTERS: { value: RequestStatus | ""; label: string }[] = [
  { value: "", label: "Semua" },
  { value: "PENDING", label: "Menunggu" },
  { value: "APPROVED", label: "Disetujui" },
  { value: "REJECTED", label: "Ditolak" },
  { value: "EXPIRED", label: "Kedaluwarsa" },
];

export function StudentHistoryPage() {
  const [status, setStatus] = useState<RequestStatus | "">("");
  const [state, setState] = useState<ListState>({ status: "loading", requests: [] });
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    listMyRequests({
      status: status || undefined,
      limit: 100,
    }, controller.signal)
      .then((requests) => {
        if (!controller.signal.aborted) setState({ status: "ready", requests });
      })
      .catch((caught) => {
        if (!controller.signal.aborted) setState({ status: "error", requests: [], message: errorMessage(caught) });
      });
    return () => controller.abort();
  }, [status, reloadKey]);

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
    <div className="space-y-6">
      <PageHeader title="Riwayat request" description="Riwayat pengajuan ompreng." />

      <Tabs value={status} onValueChange={(value) => changeFilter(setStatus, value as RequestStatus | "")}>
        <TabsList
          variant="line"
          className="h-10 w-full justify-start gap-1 overflow-x-auto border-b border-outline-variant p-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {STATUS_FILTERS.map((filter) => (
            <TabsTrigger
              key={filter.value || "all"}
              value={filter.value}
              className="flex-none shrink-0 rounded-none px-2 text-xs sm:text-sm"
            >
              {filter.label}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      <div className="flex items-center justify-between">
        <h2 className="text-base font-medium">Daftar request</h2>
        <span className="text-xs text-muted-foreground">
          {state.status === "ready"
            ? `${requests.length} request${pendingCount > 0 ? ` · ${pendingCount} menunggu` : ""}`
            : ""}
        </span>
      </div>

      {state.status === "loading" ? (
        <LoadingState label="Memuat riwayat…" />
      ) : state.status === "error" ? (
        <ErrorState message={state.message ?? "Riwayat gagal dimuat."} onRetry={retry} />
      ) : requests.length === 0 ? (
        <div className="rounded-lg border border-dashed py-10 text-center text-sm text-muted-foreground">
          {status
            ? "Tidak ada request pada filter ini."
            : "Belum ada request."}
        </div>
      ) : (
        <div className="space-y-3">
          {requests.map((request) => (
            <Card key={request.id}>
              <CardContent className="space-y-3 py-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-medium">
                      {REQUEST_TYPE_LABELS[request.type]} · {request.quantity} porsi
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {formatDateTime(request.createdAt)}
                      {request.class ? ` · ${request.class.name}` : ""}
                    </p>
                  </div>
                  <RequestStatusBadge status={request.status} />
                </div>

                <dl className="grid grid-cols-2 gap-2 text-xs">
                  <div>
                    <dt className="text-muted-foreground">Tanggal menu</dt>
                    <dd className="font-medium">{formatDateLong(request.qrSession.date)}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Jumlah</dt>
                    <dd className="font-medium">{request.quantity} porsi</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Direview oleh</dt>
                    <dd className="font-medium">{request.reviewedBy ? request.reviewedBy.name : "—"}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">
                      {request.status === "EXPIRED" ? "Waktu kedaluwarsa" : "Waktu review"}
                    </dt>
                    <dd className="font-medium">{request.reviewedAt ? formatDateTime(request.reviewedAt) : "—"}</dd>
                  </div>
                </dl>

                {request.rejectionReason ? (
                  <p className="rounded-md border border-destructive/20 bg-destructive/5 px-3 py-2 text-xs text-destructive">
                    Alasan penolakan: {request.rejectionReason}
                  </p>
                ) : null}

                {request.status === "APPROVED" ? (
                  <p className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
                    {request.log
                      ? `Tercatat pada distribusi kelas: ${request.log.quantity} porsi.`
                      : "Menunggu pencatatan."}
                  </p>
                ) : null}

              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
