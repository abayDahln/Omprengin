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
  /** Accessible label for the raised center button. */
  label: string;
  /** Short text under the center button. */
  text: string;
  icon: IconName;
}

/**
 * The raised center button of the mobile bar. It replaces the QR/Scan tab: the
 * destination opens the camera right away. Admins have nothing to scan, so they
 * keep a plain bar.
 */
export const SCAN_ACTION: Partial<Record<Role, ScanAction>> = {
  STAFF_SEKOLAH: { to: "/staff/qr", label: "Buka QR saya", text: "QR", icon: "qr" },
  SISWA: { to: "/siswa/scan", label: "Buka kamera scan", text: "Scan", icon: "scan" },
};

/**
 * Bottom-bar tabs only. Roles with a scan action show four tabs around the raised
 * center button; admins keep a plain three-tab bar.
 */
export const MOBILE_NAV_ITEMS: Record<Role, NavItem[]> = {
  ADMIN_DAPUR: [
    { to: "/admin", label: "Beranda", icon: "home", end: true },
    { to: "/admin/menu", label: "Menu", icon: "utensils" },
    { to: "/admin/rekap", label: "Rekap", icon: "chart" },
  ],
  // Four tabs around the raised QR button; Profil sits at the right corner.
  STAFF_SEKOLAH: [
    { to: "/staff", label: "Beranda", icon: "home", end: true },
    { to: "/staff/requests", label: "Request", icon: "inbox" },
    { to: "/staff/classes", label: "Kelola", icon: "users" },
    { to: "/staff/profil", label: "Profil", icon: "user" },
  ],
  // Profil stays here so the raised scan button keeps its five even slots.
  // It is also reachable from the avatar menu in the mobile top bar.
  SISWA: [
    { to: "/siswa", label: "Beranda", icon: "home", end: true },
    { to: "/siswa/menu", label: "Menu", icon: "utensils" },
    { to: "/siswa/riwayat", label: "Riwayat", icon: "history" },
    { to: "/siswa/profil", label: "Profil", icon: "user" },
  ],
};
