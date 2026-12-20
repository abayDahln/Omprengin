import { AppError } from "../../utils/errors.js";

export const TRANSACTIONS_CLOSED_MESSAGE = "Transactions are closed unless the MBG logistics status is arrived.";
export const REQUEST_EXPIRED_MESSAGE = "This request has expired.";

/** Pickup and return transactions are only allowed while MBG has arrived. */
export function assertTransactionsOpen(logisticsStatus) {
  if (logisticsStatus !== "ARRIVED") {
    throw new AppError(409, TRANSACTIONS_CLOSED_MESSAGE);
  }
}

/** Pending requests cannot outlive the QR session they were created from. */
export async function expireStaleRequests(client, now = new Date()) {
  await client.distributionRequest.updateMany({
    where: { status: "PENDING", qrSession: { expiresAt: { lte: now } } },
    data: { status: "EXPIRED", reviewedAt: now },
  });
}

export function expirePendingForDate(client, date, now = new Date()) {
  return client.distributionRequest.updateMany({
    where: { status: "PENDING", qrSession: { date } },
    data: { status: "EXPIRED", reviewedAt: now },
  });
}

/** Expires active QR tokens and pending requests for the date. */
export async function closeTransactions(tx, date, now = new Date()) {
  await tx.qrSession.updateMany({
    where: { date, usedAt: null, expiresAt: { gt: now } },
    data: { expiresAt: now },
  });
  await expirePendingForDate(tx, date, now);
}
