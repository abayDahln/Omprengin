import { useEffect, useState } from "react";
import { toast } from "sonner";
import { PageHeader } from "../../components/PageHeader";
import { AppAlert, ErrorState, LoadingState } from "../../components/feedback";
import { FormField } from "../../components/FormField";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatDateTime, jakartaToday } from "../../lib/dates";
import { ApiError, errorMessage } from "../../lib/http";
import { REQUEST_STATUS_LABELS, REQUEST_TYPE_LABELS } from "../../lib/labels";
import type { DistributionRequest, RequestStatus, RequestType } from "../../lib/types";
import {
  TRANSACTIONS_CLOSED_MESSAGE,
  transactionsClosedMessage,
  transactionsOpen,
} from "../menu/transaction-window";
import { useTodayMenu } from "../menu/useTodayMenu";
import { approveRequest, listStaffRequests, rejectRequest } from "./api";
import { RequestStatusBadge } from "./RequestStatusBadge";

type ListState = { status: "loading" | "ready" | "error"; requests: DistributionRequest[]; message?: string };

const STATUS_FILTERS: { value: RequestStatus | ""; label: string }[] = [
  { value: "", label: "Semua" },
  { value: "PENDING", label: "Menunggu" },
  { value: "APPROVED", label: "Disetujui" },
  { value: "REJECTED", label: "Ditolak" },
  { value: "EXPIRED", label: "Kedaluwarsa" },
];

function translateActionError(caught: unknown): string {
  if (!(caught instanceof ApiError)) return errorMessage(caught);
  if (caught.status === 403) return "Hanya pembuat QR yang bisa meninjau.";
  if (caught.status === 404) return "Request tidak ditemukan.";
  if (caught.status === 409) {
    const message = caught.message.toLowerCase();
    if (message.includes("transactions are closed")) return TRANSACTIONS_CLOSED_MESSAGE;
    if (message.includes("expired")) return "Request sudah kedaluwarsa.";
    if (message.includes("daily mbg total")) return "Total MBG harian sudah tercapai.";
    if (message.includes("capacity")) return "Melebihi kapasitas kelas.";
    if (message.includes("return quantity")) return "Jumlah pengembalian melebihi jumlah yang diambil.";
    if (message.includes("pickups are closed")) return "Pengambilan sudah ditutup karena pengembalian dimulai.";
    if (message.includes("no pickup to return")) return "Belum ada pengambilan untuk penerima ini.";
    if (message.includes("already been reviewed")) return "Request sudah ditinjau.";
    return "Request tidak bisa diproses. Coba lagi.";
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
  const { state: menuState } = useTodayMenu();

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

  function changeStatus(next: string) {
    setStatus(next as RequestStatus | "");
    setState({ status: "loading", requests: [] });
  }

  function changeType(next: string) {
    setType(next as RequestType | "");
    setState({ status: "loading", requests: [] });
  }

  function changeDate(next: string) {
    setDate(next);
    setState({ status: "loading", requests: [] });
  }

  function retry() {
    setState({ status: "loading", requests: [] });
    refresh();
  }

  async function handleApprove(id: number) {
    setActionId(id);
    try {
      await approveRequest(id);
      toast.success("Request disetujui.");
      refresh();
    } catch (caught) {
      toast.error(translateActionError(caught));
      refresh();
    } finally {
      setActionId(null);
    }
  }

  async function handleReject(id: number) {
    const trimmed = reason.trim();
    if (!trimmed) {
      toast.error("Isi alasan penolakan.");
      return;
    }
    setActionId(id);
    try {
      await rejectRequest(id, trimmed);
      toast.success("Request ditolak.");
      setRejectingId(null);
      setReason("");
      refresh();
    } catch (caught) {
      toast.error(translateActionError(caught));
      refresh();
    } finally {
      setActionId(null);
    }
  }

  const requests = state.requests;
  const transactionsClosedToday = date === jakartaToday()
    && menuState.status === "ready"
    && !transactionsOpen(menuState.menu);

  return (
    <div className="space-y-4">
      <PageHeader title="Antrean request" description="Request dari QR Anda." />

      <div className="space-y-3">
        <Tabs value={status} onValueChange={changeStatus} aria-label="Filter status request">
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

        <div className="grid grid-cols-2 gap-3">
          <FormField label={<span className="text-xs font-medium">Tanggal</span>} htmlFor="request-date">
            <Input
              id="request-date"
              type="date"
              value={date}
              onChange={(event) => changeDate(event.target.value)}
              className="h-10 rounded-md px-3 text-sm"
            />
          </FormField>
          <FormField label={<span className="text-xs font-medium">Jenis</span>} htmlFor="request-type">
            <Select value={type || "all"} onValueChange={(value) => changeType(value === "all" ? "" : value)}>
              <SelectTrigger id="request-type" size="sm" className="w-full rounded-md px-3">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Semua jenis</SelectItem>
                <SelectItem value="PICKUP">Pengambilan</SelectItem>
                <SelectItem value="RETURN">Pengembalian</SelectItem>
              </SelectContent>
            </Select>
          </FormField>
        </div>
      </div>

      {transactionsClosedToday ? (
        <AppAlert tone="info">{transactionsClosedMessage(menuState.menu)}</AppAlert>
      ) : null}

      <div className="flex items-center justify-between">
        <h2 className="text-base font-medium">Daftar request</h2>
        <span className="text-xs text-muted-foreground">{state.status === "ready" ? `${requests.length} request` : ""}</span>
      </div>

      {state.status === "loading" ? (
        <LoadingState label="Memuat request…" />
      ) : state.status === "error" ? (
        <ErrorState message={state.message ?? "Request gagal dimuat."} onRetry={retry} />
      ) : requests.length === 0 ? (
        <div className="rounded-lg border border-dashed py-10 text-center text-sm text-muted-foreground">
          Tidak ada request {status ? REQUEST_STATUS_LABELS[status].toLowerCase() : ""} pada filter ini.
        </div>
      ) : (
        <div className="space-y-3">
          {requests.map((request) => {
            const busy = actionId === request.id;
            return (
              <Card key={request.id}>
                <CardContent className="space-y-3 py-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{request.requester.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {request.class?.name ?? "Makan staff"} · @{request.requester.username}
                      </p>
                    </div>
                    <RequestStatusBadge status={request.status} />
                  </div>

                  <dl className="grid grid-cols-2 gap-2 text-xs">
                    <div>
                      <dt className="text-muted-foreground">Jenis</dt>
                      <dd className="font-medium">{REQUEST_TYPE_LABELS[request.type]}</dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">Jumlah</dt>
                      <dd className="font-medium">{request.quantity} porsi</dd>
                    </div>
                    {request.scannedById !== request.requesterId ? (
                      <div>
                        <dt className="text-muted-foreground">Dipindai oleh</dt>
                        <dd className="font-medium">{request.scannedBy.name}</dd>
                      </div>
                    ) : null}
                    <div>
                      <dt className="text-muted-foreground">Waktu</dt>
                      <dd className="font-medium">{formatDateTime(request.createdAt)}</dd>
                    </div>
                  </dl>

                  {request.rejectionReason ? (
                    <p className="rounded-md border border-destructive/20 bg-destructive/5 px-3 py-2 text-xs text-destructive">
                      Alasan: {request.rejectionReason}
                    </p>
                  ) : null}

                  {request.status === "PENDING" ? (
                    <div className="flex flex-wrap gap-2 border-t pt-3">
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => void handleApprove(request.id)}
                        loading={busy && rejectingId !== request.id}
                        disabled={(actionId !== null && !busy) || transactionsClosedToday}
                      >
                        Setujui
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="destructive"
                        onClick={() => {
                          setRejectingId(request.id);
                          setReason("");
                        }}
                        disabled={actionId !== null}
                      >
                        Tolak
                      </Button>
                    </div>
                  ) : null}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <Dialog
        open={rejectingId !== null}
        onOpenChange={(open) => {
          if (!open) {
            setRejectingId(null);
            setReason("");
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Tolak request?</DialogTitle>
          </DialogHeader>
          <FormField label="Alasan penolakan" htmlFor="reject-reason">
            <Textarea
              id="reject-reason"
              rows={3}
              maxLength={500}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder="mis. jumlah melebihi kapasitas kelas"
              disabled={actionId !== null}
            />
          </FormField>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setRejectingId(null);
                setReason("");
              }}
              disabled={actionId !== null}
            >
              Batal
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={() => rejectingId !== null && void handleReject(rejectingId)}
              loading={actionId !== null}
              disabled={!reason.trim()}
            >
              Kirim penolakan
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
