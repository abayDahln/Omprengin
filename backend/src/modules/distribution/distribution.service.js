import { prisma } from "../../config/database.js";
import { AppError } from "../../utils/errors.js";
import { parseDateOnly, todayDate } from "../../utils/date.js";
import { serializeMenu } from "../../utils/domain.js";

const DISTRIBUTION_SUMMARY = {
  class: { select: { id: true, name: true, studentCapacity: true } },
  user: { select: { id: true, name: true, username: true, email: true } },
  menu: {
    select: {
      id: true,
      menuItems: true,
      date: true,
      totalProduced: true,
      safeUntil: true,
      logisticsStatus: true,
    },
  },
};

// The recap can contain hundreds of rows; audit logs would multiply the payload for
// data the screen does not render, so they are only loaded for the single-row view.
const DISTRIBUTION_DETAILS = {
  ...DISTRIBUTION_SUMMARY,
  logs: {
    orderBy: { recordedAt: "asc" },
    select: {
      id: true,
      userId: true,
      requestId: true,
      actionType: true,
      quantity: true,
      recordedAt: true,
      user: { select: { id: true, name: true, role: true } },
    },
  },
};

const serializeDistribution = (distribution) => distribution && {
  ...distribution,
  menu: serializeMenu(distribution.menu),
};

/** A student account is always tied to exactly one class. */
async function classFor(db, user) {
  if (user.role !== "SISWA" || !user.classId) {
    throw new AppError(403, "This account is not linked to a class.");
  }
  const classRecord = await db.class.findUnique({
    where: { id: user.classId },
    select: { id: true, name: true, studentCapacity: true },
  });
  if (!classRecord) throw new AppError(403, "The class for this account was not found.");
  return classRecord;
}

export async function getClassDistribution(user) {
  const classRecord = await classFor(prisma, user);
  const distribution = await prisma.distribution.findUnique({
    where: { classId_date: { classId: classRecord.id, date: todayDate() } },
    include: DISTRIBUTION_DETAILS,
  });
  return { class: classRecord, distribution: serializeDistribution(distribution) };
}

const total = (items) => items.reduce((sum, item) => ({
  count: sum.count + 1,
  picked_up: sum.picked_up + item.totalPickedUp,
  returned: sum.returned + item.totalReturned,
  missing: sum.missing + (item.totalPickedUp - item.totalReturned),
}), { count: 0, picked_up: 0, returned: 0, missing: 0 });

export async function getRecap(dateInput, classId) {
  const date = dateInput ? parseDateOnly(dateInput) : todayDate();
  const distributions = await prisma.distribution.findMany({
    where: { date, ...(classId ? { classId } : {}) },
    orderBy: [{ class: { name: "asc" } }, { user: { name: "asc" } }],
    include: DISTRIBUTION_SUMMARY,
  });
  return {
    date,
    summary: total(distributions),
    distributions: distributions.map(serializeDistribution),
  };
}

/**
 * Staff closes a day: every distribution whose containers are not all back
 * is marked as a discrepancy. Idempotent; safe to call more than once.
 */
export async function closeDay(dateInput) {
  const day = dateInput ? parseDateOnly(dateInput) : todayDate();
  if (day > todayDate()) throw new AppError(400, "A future date cannot be closed.");
  // Column-to-column comparison is not expressible in Prisma's filter API, so this is raw SQL.
  const marked = await prisma.$executeRaw`
    UPDATE distributions
    SET status = 'selisih'
    WHERE date = ${day}::date
      AND total_returned < total_picked_up
      AND status <> 'selisih'`;
  return { date: day, discrepancies_marked: marked };
}
