import { apiFetch } from "../../lib/http";
import type { ClassSummary, CloseDayResult, Distribution, Recap } from "../../lib/types";

export function fetchRecap(date: string, classId?: number, signal?: AbortSignal): Promise<Recap> {
  const params = new URLSearchParams({ date });
  if (classId) params.set("class_id", String(classId));
  return apiFetch<Recap>(`/distributions/recap?${params.toString()}`, { signal });
}

export function fetchMyClass(signal?: AbortSignal): Promise<{ class: ClassSummary; distribution: Distribution | null }> {
  return apiFetch<{ class: ClassSummary; distribution: Distribution | null }>("/distributions/my-class", { signal });
}

export function closeDay(date: string): Promise<CloseDayResult> {
  return apiFetch<CloseDayResult>("/distributions/close-day", { method: "POST", body: { date } });
}
