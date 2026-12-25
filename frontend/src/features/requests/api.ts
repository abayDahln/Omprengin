import { API_BASE, apiFetch, UNAUTHORIZED_EVENT } from "../../lib/http";
import { clearSession, readToken } from "../../lib/auth-storage";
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

export interface MyMealStatus {
  date: string;
  pickedUp: number;
  returned: number;
  outstanding: number;
  canReturn: boolean;
}

export async function getMyMealStatus(signal?: AbortSignal): Promise<MyMealStatus> {
  return apiFetch<MyMealStatus>("/distribution-requests/my-status", { signal });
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

export async function streamPendingCount(
  onCount: (count: number) => void,
  signal: AbortSignal,
): Promise<void> {
  const token = readToken();
  const response = await fetch(`${API_BASE}/distribution-requests/pending-count/stream`, {
    method: "GET",
    headers: {
      Accept: "text/event-stream",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    cache: "no-store",
    signal,
  });

  if (response.status === 401 && token) {
    clearSession();
    window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
    return;
  }
  if (!response.ok || !response.body) throw new Error("Pending count stream failed.");

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  try {
    while (!signal.aborted) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true }).replace(/\r\n/g, "\n");
      let boundary = buffer.indexOf("\n\n");
      while (boundary !== -1) {
        const block = buffer.slice(0, boundary);
        buffer = buffer.slice(boundary + 2);
        for (const line of block.split("\n")) {
          if (!line.startsWith("data:")) continue;
          const count = Number(line.slice(5).trim());
          if (Number.isInteger(count) && count >= 0) onCount(count);
        }
        boundary = buffer.indexOf("\n\n");
      }
    }
  } finally {
    reader.releaseLock();
  }
}
