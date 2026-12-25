import type { IconName } from "../../components/Icon";
import type { Role } from "../../lib/types";

export interface NavItem {
  to: string;
  label: string;
  icon: IconName;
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
    { to: "/staff/classes", label: "Kelola", icon: "users" },
    { to: "/staff/profil", label: "Profil", icon: "user" },
  ],
  SISWA: [
    { to: "/siswa", label: "Beranda", icon: "home", end: true },
    { to: "/siswa/menu", label: "Menu", icon: "utensils" },
    { to: "/siswa/scan", label: "Scan", icon: "scan" },
    { to: "/siswa/riwayat", label: "Riwayat", icon: "history" },
    { to: "/siswa/profil", label: "Profil", icon: "user" },
  ],
};

export interface ScanAction {
  to: string;
  label: string;
  text: string;
  icon: IconName;
}

export const SCAN_ACTION: Partial<Record<Role, ScanAction>> = {
  STAFF_SEKOLAH: { to: "/staff/qr", label: "Buka QR saya", text: "QR", icon: "qr" },
  SISWA: { to: "/siswa/scan", label: "Buka kamera scan", text: "Scan", icon: "scan" },
};

export const MOBILE_NAV_ITEMS: Record<Role, NavItem[]> = {
  ADMIN_DAPUR: [
    { to: "/admin", label: "Beranda", icon: "home", end: true },
    { to: "/admin/menu", label: "Menu", icon: "utensils" },
    { to: "/admin/rekap", label: "Rekap", icon: "chart" },
    { to: "/admin/profil", label: "Profil", icon: "user" },
  ],
  STAFF_SEKOLAH: [
    { to: "/staff", label: "Beranda", icon: "home", end: true },
    { to: "/staff/requests", label: "Request", icon: "inbox" },
    { to: "/staff/classes", label: "Kelola", icon: "users" },
    { to: "/staff/profil", label: "Profil", icon: "user" },
  ],
  SISWA: [
    { to: "/siswa", label: "Beranda", icon: "home", end: true },
    { to: "/siswa/menu", label: "Menu", icon: "utensils" },
    { to: "/siswa/riwayat", label: "Riwayat", icon: "history" },
    { to: "/siswa/profil", label: "Profil", icon: "user" },
  ],
};
