import { createHash } from "node:crypto";
import { prisma } from "../../config/database.js";
import { AppError } from "../../utils/errors.js";
import { parseDateOnly, todayDate } from "../../utils/date.js";
import { activeEnrollmentFor, PERSONAL_ROLES, serializeMenu } from "../../utils/domain.js";

/** Teachers and staff record their own single container. */
export const PERSONAL_CAPACITY = 1;

const DISTRIBUTION_DETAILS = {
  menu: { select: { id: true, menuName: true, date: true, safeUntil: true, logisticsStatus: true } },
  logs: { orderBy: { recordedAt: "asc" }, select: { id: true, userId: true, actionType: true, quantity: true, recordedAt: true } },
};

const serializeDistribution = (distribution) => distribution && { ...distribution, menu: serializeMenu(distribution.menu) };

async function validateSession(tx, rawToken, expectedType) {
  const tokenHash = createHash("sha256").update(rawToken).digest("hex");
  const session = await tx.qrSession.findUnique({ where: { qrToken: tokenHash } });
  if (!session || session.type !== expectedType) throw new AppError(401, "The QR session is invalid for this action.");
  if (session.expiresAt <= new Date()) throw new AppError(401, "The QR session has expired.");
  return session;
}

/**
 * Who a distribution belongs to and how many containers it may hold:
 * students share their class quota; teachers and staff get one container each.
 */
async function ownerFor(db, user) {
  if (user.role === "STUDENT") {
    const { class: classRecord } = await activeEnrollmentFor(db, user.id);
    return { where: { classId: classRecord.id }, capacity: classRecord.studentCapacity, classRecord };
  }
  return { where: { userId: user.id }, capacity: PERSONAL_CAPACITY, classRecord: null };
}

const ownerKey = (owner, date) => (owner.where.classId
  ? { classId_date: { classId: owner.where.classId, date } }
  : { userId_date: { userId: owner.where.userId, date } });

/**
 * Finds (or creates) the owner's distribution for the session date and locks its row
 * with SELECT ... FOR UPDATE. Concurrent requests for the same owner queue on this
 * row lock only; others are unaffected. Returns the fresh, locked row.
 */
async function lockDistribution(tx, owner, requestedId, date) {
  let distributionId = requestedId;
  if (!distributionId) {
    const menu = await tx.dailyMenu.findUnique({ where: { date }, select: { id: true } });
    if (!menu) throw new AppError(404, "No menu was found for the QR session date.");
    ({ id: distributionId } = await tx.distribution.upsert({
      where: ownerKey(owner, date),
      create: { ...owner.where, menuId: menu.id, date },
      update: {},
      select: { id: true },
    }));
  }

  await tx.$queryRaw`SELECT id FROM distributions WHERE id = ${distributionId} FOR UPDATE`;
  const distribution = await tx.distribution.findUnique({ where: { id: distributionId } });
  const ownsIt = distribution && (owner.where.classId
    ? distribution.classId === owner.where.classId
    : distribution.userId === owner.where.userId);
  if (!ownsIt || distribution.date.getTime() !== date.getTime()) {
    throw new AppError(404, "No distribution was found for this session.");
  }
  return distribution;
}

/** Shared transaction for pickup and return: validate, lock, apply rule, write log. */
async function recordAction(user, input, actionType, applyRule) {
  return prisma.$transaction(async (tx) => {
    const session = await validateSession(tx, input.qr_token, actionType);
    const owner = await ownerFor(tx, user);
    const distribution = await lockDistribution(tx, owner, input.distribution_id, session.date);
    const data = applyRule(distribution, owner.capacity, input.quantity);

    return tx.distribution.update({
      where: { id: distribution.id },
      data: {
        ...data,
        logs: { create: { qrSessionId: session.id, userId: user.id, actionType, quantity: input.quantity } },
      },
      include: { logs: { orderBy: { recordedAt: "desc" }, take: 1 } },
    });
  });
}

export function recordPickup(user, input) {
  return recordAction(user, input, "PICKUP", (distribution, capacity, quantity) => {
    if (distribution.totalReturned > 0) {
      throw new AppError(409, "Pickups are closed because the return process has started.");
    }
    const totalPickedUp = distribution.totalPickedUp + quantity;
    if (totalPickedUp > capacity) {
      throw new AppError(409, `The pickup would exceed the capacity (${capacity}).`);
    }
    return { totalPickedUp, status: totalPickedUp === capacity ? "FULFILLED" : "PARTIAL" };
  });
}

export function recordReturn(user, input) {
  return recordAction(user, input, "RETURN", (distribution, _capacity, quantity) => {
    const totalReturned = distribution.totalReturned + quantity;
    if (totalReturned > distribution.totalPickedUp) {
      throw new AppError(409, "The return quantity cannot exceed the quantity picked up.");
    }
    // A late return can still settle a day that was closed with a discrepancy.
    const settled = totalReturned === distribution.totalPickedUp;
    const status = settled ? "RETURNED" : distribution.status === "DISCREPANCY" ? "DISCREPANCY" : "PARTIALLY_RETURNED";
    return { totalReturned, status };
  });
}

export async function getClassDistribution(userId) {
  const enrollment = await activeEnrollmentFor(prisma, userId);
  const distribution = await prisma.distribution.findUnique({
    where: { classId_date: { classId: enrollment.classId, date: todayDate() } },
    include: DISTRIBUTION_DETAILS,
  });
  return {
    class: { id: enrollment.class.id, name: enrollment.class.name, studentCapacity: enrollment.class.studentCapacity },
    distribution: serializeDistribution(distribution),
  };
}

/** Today's personal distribution for teachers and staff. */
export async function getPersonalDistribution(userId) {
  const distribution = await prisma.distribution.findUnique({
    where: { userId_date: { userId, date: todayDate() } },
    include: DISTRIBUTION_DETAILS,
  });
  return { capacity: PERSONAL_CAPACITY, distribution: serializeDistribution(distribution) };
}

/**
 * Supervisor closes a day: every distribution (class or personal) whose containers are
 * not all back is marked as a discrepancy (FR-09). Idempotent; safe to call more than once.
 */
export async function closeDay(date) {
  const day = date ? parseDateOnly(date) : todayDate();
  // Column-to-column comparison is not expressible in Prisma's filter API, so this is raw SQL.
  const marked = await prisma.$executeRaw`
    UPDATE distributions
    SET status = 'selisih'
    WHERE date = ${day}::date
      AND total_returned < total_picked_up
      AND status <> 'selisih'`;
  return { date: day, discrepancies_marked: marked };
}
