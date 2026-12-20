import type { DistributionStatus, LogisticsStatus, RequestStatus, RequestType } from "./types";

export const LOGISTICS_LABELS: Record<LogisticsStatus, string> = {
  no_activity: "Belum aktif",
  cooking: "Sedang dimasak",
  in_transit: "Dalam perjalanan",
  arrived: "Sudah sampai",
  containers_returned: "Sudah dikembalikan",
};

export const LOGISTICS_OPTIONS = (Object.keys(LOGISTICS_LABELS) as LogisticsStatus[]).map((value) => ({
  value,
  label: LOGISTICS_LABELS[value],
}));

export const DISTRIBUTION_STATUS_LABELS: Record<DistributionStatus, string> = {
  NOT_PICKED_UP: "Belum diambil",
  PARTIAL: "Sebagian",
  FULFILLED: "Terpenuhi",
  PARTIALLY_RETURNED: "Sebagian kembali",
  RETURNED: "Dikembalikan",
};

export const DISTRIBUTION_STATUS_TONES: Record<DistributionStatus, string> = {
  NOT_PICKED_UP: "bg-brand-50 text-muted-foreground border-line",
  PARTIAL: "bg-amber-50 text-amber-800 border-amber-200",
  FULFILLED: "bg-sky-50 text-sky-800 border-sky-200",
  PARTIALLY_RETURNED: "bg-violet-50 text-violet-800 border-violet-200",
  RETURNED: "bg-emerald-50 text-emerald-800 border-emerald-200",
};

export const REQUEST_STATUS_LABELS: Record<RequestStatus, string> = {
  PENDING: "Menunggu",
  APPROVED: "Disetujui",
  REJECTED: "Ditolak",
  EXPIRED: "Kedaluwarsa",
};

export const REQUEST_STATUS_TONES: Record<RequestStatus, string> = {
  PENDING: "bg-amber-50 text-amber-800 border-amber-200",
  APPROVED: "bg-emerald-50 text-emerald-800 border-emerald-200",
  REJECTED: "bg-red-50 text-red-700 border-red-200",
  EXPIRED: "bg-slate-50 text-slate-700 border-slate-200",
};

export const REQUEST_TYPE_LABELS: Record<RequestType, string> = {
  PICKUP: "Pengambilan",
  RETURN: "Pengembalian",
};
