import type { Role } from "../../lib/types";

export const ROLE_LABEL: Record<Role, string> = {
  ADMIN_DAPUR: "Admin Dapur",
  STAFF_SEKOLAH: "Staff Sekolah",
  SISWA: "Siswa",
};

export function roleHome(role: Role): string {
  switch (role) {
    case "ADMIN_DAPUR":
      return "/admin";
    case "STAFF_SEKOLAH":
      return "/staff";
    case "SISWA":
      return "/siswa";
  }
}
