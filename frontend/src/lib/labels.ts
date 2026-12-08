import type { DistributionStatus, LogisticsStatus, RequestStatus, RequestType } from "./types";

export const LOGISTICS_LABELS: Record<LogisticsStatus, string> = {
  no_activity: "Belum ada aktivitas",
  cooking: "Sedang dimasak",
  in_transit: "Dalam perjalanan",
  arrived: "Sudah sampai",
  containers_returned: "Sudah dikembalikan",
};

export const LOGISTICS_OPTIONS = (Object.keys(LOGISTICS_LABELS) as LogisticsStatus[]).map((value) => ({
  value,
  label: LOGISTICS_LABELS[value],
}));

export const LOGISTICS_TONES: Record<LogisticsStatus, string> = {
  no_activity: "bg-brand-50 text-muted ring-line",
  cooking: "bg-amber-50 text-amber-800 ring-amber-100",
  in_transit: "bg-sky-50 text-sky-800 ring-sky-100",
  arrived: "bg-emerald-50 text-emerald-800 ring-emerald-100",
  containers_returned: "bg-brand-50 text-brand-700 ring-brand-100",
};

export const DISTRIBUTION_STATUS_LABELS: Record<DistributionStatus, string> = {
  NOT_PICKED_UP: "Belum diambil",
  PARTIAL: "Sebagian",
  FULFILLED: "Terpenuhi",
  PARTIALLY_RETURNED: "Sebagian kembali",
  RETURNED: "Dikembalikan",
  DISCREPANCY: "Selisih",
};

export const DISTRIBUTION_STATUS_TONES: Record<DistributionStatus, string> = {
  NOT_PICKED_UP: "bg-brand-50 text-muted ring-line",
  PARTIAL: "bg-amber-50 text-amber-800 ring-amber-100",
  FULFILLED: "bg-sky-50 text-sky-800 ring-sky-100",
  PARTIALLY_RETURNED: "bg-violet-50 text-violet-800 ring-violet-100",
  RETURNED: "bg-emerald-50 text-emerald-800 ring-emerald-100",
  DISCREPANCY: "bg-red-50 text-red-700 ring-red-100",
};

export const REQUEST_STATUS_LABELS: Record<RequestStatus, string> = {
  PENDING: "Menunggu",
  APPROVED: "Disetujui",
  REJECTED: "Ditolak",
};

export const REQUEST_STATUS_TONES: Record<RequestStatus, string> = {
  PENDING: "bg-amber-50 text-amber-800 ring-amber-100",
  APPROVED: "bg-emerald-50 text-emerald-800 ring-emerald-100",
  REJECTED: "bg-red-50 text-red-700 ring-red-100",
};

export const REQUEST_TYPE_LABELS: Record<RequestType, string> = {
  PICKUP: "Pengambilan",
  RETURN: "Pengembalian",
};
