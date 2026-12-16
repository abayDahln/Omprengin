import { ApiError, apiFetch } from "../../lib/http";
import type { LogisticsStatus, Menu } from "../../lib/types";

export interface MenuInput {
  date: string;
  menu_items: string[];
  total_produced: number;
  calories: number;
  protein: number;
  carbohydrates: number;
  fat: number;
  fiber: number;
  safe_until: string;
  logistics_status?: LogisticsStatus;
}

/** Public today's menu; 404 simply means the kitchen has not filled it yet. */
export async function fetchTodayMenu(signal?: AbortSignal): Promise<Menu | null> {
  try {
    const { menu } = await apiFetch<{ menu: Menu }>("/menus/today", { auth: false, signal });
    return menu;
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null;
    throw error;
  }
}

/** Returns null when the date has no menu yet; other errors are rethrown. */
export async function fetchMenu(date: string, signal?: AbortSignal): Promise<Menu | null> {
  try {
    const { menu } = await apiFetch<{ menu: Menu }>(`/menus?date=${encodeURIComponent(date)}`, { signal });
    return menu;
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null;
    throw error;
  }
}

/** Admin history list, newest first. */
export async function listMenus(
  params: { from?: string; to?: string; limit?: number } = {},
  signal?: AbortSignal,
): Promise<Menu[]> {
  const query = new URLSearchParams();
  if (params.from) query.set("from", params.from);
  if (params.to) query.set("to", params.to);
  if (params.limit) query.set("limit", String(params.limit));
  const suffix = query.toString() ? `?${query.toString()}` : "";
  const { menus } = await apiFetch<{ menus: Menu[] }>(`/menus/history${suffix}`, { signal });
  return menus;
}

export async function saveMenu(input: MenuInput): Promise<Menu> {
  const { menu } = await apiFetch<{ menu: Menu }>("/menus", { method: "POST", body: input });
  return menu;
}

export async function updateMenuLogistics(id: number, status: LogisticsStatus): Promise<Menu> {
  const { menu } = await apiFetch<{ menu: Menu }>(`/menus/${id}/logistics`, {
    method: "PATCH",
    body: { logistics_status: status },
  });
  return menu;
}

export async function uploadMenuImage(id: number, file: File): Promise<Menu> {
  const formData = new FormData();
  formData.append("image", file);
  // A 5 MB photo over a slow school connection needs more than the default deadline.
  const { menu } = await apiFetch<{ menu: Menu }>(`/menus/${id}/image`, {
    method: "POST",
    formData,
    timeoutMs: 120_000,
  });
  return menu;
}

export async function removeMenuImage(id: number): Promise<Menu> {
  const { menu } = await apiFetch<{ menu: Menu }>(`/menus/${id}/image`, { method: "DELETE" });
  return menu;
}

export async function removeMenu(id: number): Promise<void> {
  await apiFetch<void>(`/menus/${id}`, { method: "DELETE" });
}
