import { ApiError } from "../../lib/http";
import type { Menu } from "../../lib/types";

/** Pickup and return transactions are only open while MBG has arrived. */
export function transactionsOpen(menu: Menu | null | undefined): boolean {
  return menu?.logisticsStatus === "arrived";
}

export const TRANSACTIONS_CLOSED_MESSAGE = "Transaksi ditutup. Hanya bisa saat MBG sudah sampai.";

export function transactionsClosedMessage(menu: Menu | null | undefined): string {
  return menu ? TRANSACTIONS_CLOSED_MESSAGE : "Transaksi ditutup. Menu belum tersedia.";
}

export function isTransactionsClosedError(error: unknown): boolean {
  return error instanceof ApiError && error.message.toLowerCase().includes("transactions are closed");
}
