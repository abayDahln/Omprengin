import { apiFetch } from "../../lib/http";
import type { StaffMember } from "../../lib/types";

export async function listStaff(signal?: AbortSignal): Promise<StaffMember[]> {
  const { staff } = await apiFetch<{ staff: StaffMember[] }>("/staff", { signal });
  return staff;
}
