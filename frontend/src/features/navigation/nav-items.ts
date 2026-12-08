import type { IconName } from "../../components/Icon";
import type { Role } from "../../lib/types";

export interface NavItem {
  to: string;
  label: string;
  icon: IconName;
  /** Only true for the role's index route so nested paths stay inactive. */
  end?: boolean;
}

export const NAV_ITEMS: Record<Role, NavItem[]> = {
  ADMIN_DAPUR: [
    { to: "/admin", label: "Beranda", icon: "home", end: true },
    { to: "/admin/menu", label: "Menu", icon: "utensils" },
    { to: "/admin/rekap", label: "Rekap", icon: "chart" },
    { to: "/admin/profil", label: "Profil", icon: "user" },
  ],
  STAFF_SEKOLAH: [
    { to: "/staff", label: "Beranda", icon: "home", end: true },
    { to: "/staff/qr", label: "QR", icon: "qr" },
    { to: "/staff/requests", label: "Request", icon: "inbox" },
    { to: "/staff/classes", label: "Kelas", icon: "users" },
    { to: "/staff/recap", label: "Rekap", icon: "chart" },
    { to: "/staff/profil", label: "Profil", icon: "user" },
  ],
  SISWA: [
    { to: "/siswa", label: "Beranda", icon: "home", end: true },
    { to: "/siswa/scan", label: "Scan", icon: "scan" },
    { to: "/siswa/riwayat", label: "Riwayat", icon: "history" },
    { to: "/siswa/profil", label: "Profil", icon: "user" },
  ],
};
