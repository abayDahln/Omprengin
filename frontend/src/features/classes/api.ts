import { apiFetch } from "../../lib/http";
import type { ClassSummary, Student } from "../../lib/types";

export async function listClasses(signal?: AbortSignal): Promise<ClassSummary[]> {
  const { classes } = await apiFetch<{ classes: ClassSummary[] }>("/classes", { auth: false, signal });
  return classes;
}

export async function createClass(input: { name: string; student_capacity: number }): Promise<ClassSummary> {
  const { class: created } = await apiFetch<{ class: ClassSummary }>("/classes", { method: "POST", body: input });
  return created;
}

export async function updateClass(
  id: number,
  input: Partial<{ name: string; student_capacity: number }>,
): Promise<ClassSummary> {
  const { class: updated } = await apiFetch<{ class: ClassSummary }>(`/classes/${id}`, { method: "PATCH", body: input });
  return updated;
}

export interface StudentPage {
  students: Student[];
  total: number;
}

export async function listStudents(
  filters: { class_id?: number; q?: string; limit?: number; offset?: number } = {},
  signal?: AbortSignal,
): Promise<StudentPage> {
  const params = new URLSearchParams();
  if (filters.class_id) params.set("class_id", String(filters.class_id));
  if (filters.q) params.set("q", filters.q);
  if (filters.limit) params.set("limit", String(filters.limit));
  if (filters.offset) params.set("offset", String(filters.offset));
  const suffix = params.toString() ? `?${params.toString()}` : "";
  return apiFetch<StudentPage>(`/students${suffix}`, { signal });
}

export async function createStudent(input: {
  name: string;
  username: string;
  password: string;
  class_id: number;
}): Promise<Student> {
  const { student } = await apiFetch<{ student: Student }>("/students", { method: "POST", body: input });
  return student;
}

export async function updateStudent(
  id: number,
  input: Partial<{ name: string; username: string; password: string; class_id: number }>,
): Promise<Student> {
  const { student } = await apiFetch<{ student: Student }>(`/students/${id}`, { method: "PATCH", body: input });
  return student;
}
