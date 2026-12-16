import { apiFetch } from "../../lib/http";
import type { DistributionRequest, RequestStatus, RequestType } from "../../lib/types";

export interface RequestFilters {
  status?: RequestStatus;
  type?: RequestType;
  date?: string;
  limit?: number;
}

function filterQuery(filters: RequestFilters): string {
  const params = new URLSearchParams();
  if (filters.status) params.set("status", filters.status);
  if (filters.type) params.set("type", filters.type);
  if (filters.date) params.set("date", filters.date);
  params.set("limit", String(filters.limit ?? 100));
  return params.toString();
}

export async function listStaffRequests(filters: RequestFilters, signal?: AbortSignal): Promise<DistributionRequest[]> {
  const { requests } = await apiFetch<{ requests: DistributionRequest[] }>(
    `/distribution-requests?${filterQuery(filters)}`,
    { signal },
  );
  return requests;
}

export async function listMyRequests(filters: RequestFilters, signal?: AbortSignal): Promise<DistributionRequest[]> {
  const { requests } = await apiFetch<{ requests: DistributionRequest[] }>(
    `/distribution-requests/mine?${filterQuery(filters)}`,
    { signal },
  );
  return requests;
}

export async function listClassRequests(filters: RequestFilters, signal?: AbortSignal): Promise<DistributionRequest[]> {
  const { requests } = await apiFetch<{ requests: DistributionRequest[] }>(
    `/distribution-requests/class?${filterQuery(filters)}`,
    { signal },
  );
  return requests;
}

export async function createRequest(input: {
  qr_token: string;
  type: RequestType;
  quantity: number;
  requester_id?: number;
}): Promise<DistributionRequest> {
  const { request } = await apiFetch<{ request: DistributionRequest }>("/distribution-requests", {
    method: "POST",
    body: input,
  });
  return request;
}

export async function approveRequest(id: number): Promise<void> {
  await apiFetch(`/distribution-requests/${id}/approve`, { method: "POST" });
}

export async function rejectRequest(id: number, reason: string): Promise<void> {
  await apiFetch(`/distribution-requests/${id}/reject`, { method: "POST", body: { reason } });
}
