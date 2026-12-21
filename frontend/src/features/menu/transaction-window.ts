import { ApiError } from "../../lib/http";
import type { Menu } from "../../lib/types";

/** Pickup and return transactions are only open while MBG has arrived. */
export function transactionsOpen(menu: Menu | null | undefined): boolean {
  return menu?.logisticsStatus === "arrived";
}

export const TRANSACTIONS_CLOSED_MESSAGE = "Transaksi ditutup. Hanya bisa saat MBG sudah sampai.";

/** Short reason shown after "Transaksi ditutup."; follows the current MBG state. */
export function transactionsClosedDetail(menu: Menu | null | undefined): string {
  switch (menu?.logisticsStatus) {
    case "containers_returned":
      return "MBG sudah dikembalikan. Kembali lagi besok.";
    case "in_transit":
      return "MBG masih dalam perjalanan.";
    case "cooking":
      return "MBG sedang dimasak.";
    case "no_activity":
      return "MBG belum aktif hari ini.";
    case "arrived":
      return "Hanya bisa saat MBG sudah sampai.";
    default:
      return "Menu belum tersedia.";
  }
}

export function transactionsClosedMessage(menu: Menu | null | undefined): string {
  return `Transaksi ditutup. ${transactionsClosedDetail(menu)}`;
}

export function isTransactionsClosedError(error: unknown): boolean {
  return error instanceof ApiError && error.message.toLowerCase().includes("transactions are closed");
}
