import { randomBytes, randomInt } from "node:crypto";
import { prisma } from "../config/database.js";

/**
 * Fills the database with realistic-looking MBG history: daily menus, QR sessions,
 * class and staff distributions, distribution requests, and their logs.
 *
 * Weekdays only, and today is left empty so the normal admin flow still starts clean.
 * Safe to run more than once: the seeded date range is cleared before it is rebuilt.
 */

const DAYS_BACK = 45;

const MENU_ITEMS = [
  "Nasi putih",
  "Ayam bakar",
  "Telur balado",
  "Tempe orek",
  "Tahu bacem",
  "Sayur bayam",
  "Sup ayam",
  "Mie goreng",
  "Perkedel kentang",
  "Sambal terasi",
  "Buah jeruk",
  "Pisang",
];

const REJECTION_REASONS = [
  "Jumlah melebihi kapasitas kelas.",
  "Pengambilan sudah ditutup.",
  "Data penerima tidak cocok.",
];

function utcDate(year, month, day) {
  return new Date(Date.UTC(year, month, day));
}

function todayUtc() {
  const now = new Date();
  return utcDate(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
}

function isWeekend(date) {
  const day = date.getUTCDay();
  return day === 0 || day === 6;
}

function addDays(date, days) {
  const next = new Date(date);
  next.setUTCDate(next.getUTCDate() + days);
  return next;
}

function randomItem() {
  return MENU_ITEMS[randomInt(0, MENU_ITEMS.length)];
}

function pickMenuItems() {
  const count = randomInt(4, 6);
  const items = new Set();
  while (items.size < count) items.add(randomItem());
  return [...items];
}

export async function seedTransactions() {
  const admin = await prisma.user.findFirst({ where: { role: "ADMIN_DAPUR" }, select: { id: true } });
  if (!admin) throw new Error("No ADMIN_DAPUR user found. Run the main seed first.");

  const staff = await prisma.user.findMany({ where: { role: "STAFF_SEKOLAH" }, select: { id: true } });
  if (staff.length === 0) throw new Error("No STAFF_SEKOLAH users found. Run the main seed first.");

  const classes = await prisma.class.findMany({
    select: { id: true, studentCapacity: true, users: { where: { role: "SISWA" }, select: { id: true }, take: 1 } },
    orderBy: { id: "asc" },
  });
  if (classes.length === 0) throw new Error("No classes found. Run the main seed first.");

  const to = addDays(todayUtc(), -1);
  const from = addDays(to, -DAYS_BACK);

  // Rebuild the range so the script can be rerun without piling up duplicates.
  await prisma.distributionLog.deleteMany({ where: { distribution: { date: { gte: from, lte: to } } } });
  await prisma.distributionRequest.deleteMany({ where: { qrSession: { date: { gte: from, lte: to } } } });
  await prisma.distribution.deleteMany({ where: { date: { gte: from, lte: to } } });

  const qrCache = new Map();

  async function qrSession(staffId, date) {
    const key = `${staffId}:${date.toISOString().slice(0, 10)}`;
    const cached = qrCache.get(key);
    if (cached) return cached;

    const existing = await prisma.qrSession.findFirst({
      where: { generatedBy: staffId, date },
      select: { id: true },
    });
    const session = existing ?? await prisma.qrSession.create({
      data: {
        generatedBy: staffId,
        date,
        qrToken: randomBytes(32).toString("hex"),
        expiresAt: addDays(date, 1),
      },
      select: { id: true },
    });
    qrCache.set(key, session.id);
    return session.id;
  }

  let menuCount = 0;
  let requestCount = 0;
  let logCount = 0;

  for (let date = from; date <= to; date = addDays(date, 1)) {
    if (isWeekend(date)) continue;

    const menu = await prisma.dailyMenu.upsert({
      where: { date },
      create: {
        createdBy: admin.id,
        date,
        menuItems: pickMenuItems(),
        totalProduced: randomInt(900, 1300),
        calories: randomInt(500, 750),
        protein: randomInt(20, 40),
        carbohydrates: randomInt(60, 90),
        fat: randomInt(10, 25),
        fiber: randomInt(3, 9),
        safeUntil: new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), 16, 59)),
        logisticsStatus: "CONTAINERS_RETURNED",
      },
      update: {},
    });
    menuCount += 1;

    const pickupStaff = staff[randomInt(0, staff.length)].id;
    const returnStaff = staff[randomInt(0, staff.length)].id;

    for (const target of classes) {
      if (target.users.length === 0) continue;
      const studentId = target.users[0].id;
      const capacity = target.studentCapacity;
      const pickupQty = randomInt(Math.max(1, Math.floor(capacity * 0.5)), capacity + 1);
      const returnedQty = Math.random() < 0.15 ? randomInt(0, Math.floor(pickupQty / 2)) : pickupQty - randomInt(0, 2);

      const distribution = await prisma.distribution.create({
        data: {
          classId: target.id,
          menuId: menu.id,
          date,
          totalPickedUp: 0,
          totalReturned: 0,
          status: "NOT_PICKED_UP",
        },
        select: { id: true },
      });

      // Pickup request: approved, and its log.
      const pickupSessionId = await qrSession(pickupStaff, date);
      const pickupRequest = await prisma.distributionRequest.create({
        data: {
          qrSessionId: pickupSessionId,
          requesterId: studentId,
          classId: target.id,
          scannedById: pickupStaff,
          type: "PICKUP",
          quantity: pickupQty,
          status: "APPROVED",
          reviewedById: pickupStaff,
          reviewedAt: new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), 8, 30)),
          createdAt: new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), 8, 0)),
        },
        select: { id: true },
      });
      await prisma.distributionLog.create({
        data: {
          distributionId: distribution.id,
          qrSessionId: pickupSessionId,
          userId: studentId,
          requestId: pickupRequest.id,
          actionType: "PICKUP",
          quantity: pickupQty,
          recordedAt: new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), 8, 30)),
        },
      });
      requestCount += 1;
      logCount += 1;

      // Return request when anything came back.
      if (returnedQty > 0) {
        const returnSessionId = await qrSession(returnStaff, date);
        const returnRequest = await prisma.distributionRequest.create({
          data: {
            qrSessionId: returnSessionId,
            requesterId: studentId,
            classId: target.id,
            scannedById: returnStaff,
            type: "RETURN",
            quantity: returnedQty,
            status: "APPROVED",
            reviewedById: returnStaff,
            reviewedAt: new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), 14, 0)),
            createdAt: new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), 13, 30)),
          },
          select: { id: true },
        });
        await prisma.distributionLog.create({
          data: {
            distributionId: distribution.id,
            qrSessionId: returnSessionId,
            userId: studentId,
            requestId: returnRequest.id,
            actionType: "RETURN",
            quantity: returnedQty,
            recordedAt: new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), 14, 0)),
          },
        });
        requestCount += 1;
        logCount += 1;
      }

      const status = returnedQty > 0
        ? (returnedQty >= pickupQty ? "RETURNED" : "PARTIALLY_RETURNED")
        : (pickupQty > 0 ? "PARTIAL" : "NOT_PICKED_UP");
      await prisma.distribution.update({
        where: { id: distribution.id },
        data: { totalPickedUp: pickupQty, totalReturned: returnedQty, status },
      });

      // A few pending or rejected requests keep the staff queue realistic.
      if (Math.random() < 0.12) {
        const pendingSessionId = await qrSession(pickupStaff, date);
        await prisma.distributionRequest.create({
          data: {
            qrSessionId: pendingSessionId,
            requesterId: studentId,
            classId: target.id,
            scannedById: pickupStaff,
            type: "PICKUP",
            quantity: randomInt(1, 5),
            status: "PENDING",
            createdAt: new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), 9, 15)),
          },
        });
        requestCount += 1;
      }
      if (Math.random() < 0.08) {
        const rejectedSessionId = await qrSession(pickupStaff, date);
        await prisma.distributionRequest.create({
          data: {
            qrSessionId: rejectedSessionId,
            requesterId: studentId,
            classId: target.id,
            scannedById: pickupStaff,
            type: "PICKUP",
            quantity: randomInt(1, 4),
            status: "REJECTED",
            reviewedById: pickupStaff,
            reviewedAt: new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), 9, 45)),
            rejectionReason: REJECTION_REASONS[randomInt(0, REJECTION_REASONS.length)],
            createdAt: new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), 9, 30)),
          },
        });
        requestCount += 1;
      }
    }

    // Staff meals: one distribution per staff member per day.
    for (const member of staff) {
      const returned = Math.random() < 0.7 ? 1 : 0;
      const distribution = await prisma.distribution.create({
        data: {
          userId: member.id,
          menuId: menu.id,
          date,
          totalPickedUp: 1,
          totalReturned: returned,
          status: returned === 1 ? "RETURNED" : "FULFILLED",
        },
        select: { id: true },
      });
      const sessionId = await qrSession(member.id, date);
      await prisma.distributionLog.create({
        data: {
          distributionId: distribution.id,
          qrSessionId: sessionId,
          userId: member.id,
          actionType: returned === 1 ? "RETURN" : "PICKUP",
          quantity: 1,
          recordedAt: new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), 11, 30)),
        },
      });
      logCount += 1;
    }
  }

  return { from, to, menuCount, requestCount, logCount };
}

try {
  const result = await seedTransactions();
  console.log(`Menus:    ${result.menuCount} days (${result.from.toISOString().slice(0, 10)} .. ${result.to.toISOString().slice(0, 10)}).`);
  console.log(`Requests: ${result.requestCount} rows.`);
  console.log(`Logs:     ${result.logCount} rows.`);
} finally {
  await prisma.$disconnect();
}
