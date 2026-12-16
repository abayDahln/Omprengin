import { createHash } from "node:crypto";
import { prisma } from "../../config/database.js";
import { AppError } from "../../utils/errors.js";

const REQUEST_INCLUDE = {
  requester: {
    select: {
      id: true,
      name: true,
      username: true,
      email: true,
      role: true,
      classId: true,
      class: { select: { id: true, name: true, studentCapacity: true } },
    },
  },
  class: { select: { id: true, name: true, studentCapacity: true } },
  scannedBy: { select: { id: true, name: true, username: true, email: true, role: true } },
  reviewedBy: { select: { id: true, name: true, username: true, email: true, role: true } },
  qrSession: { select: { id: true, date: true, generatedBy: true, expiresAt: true } },
  log: { select: { id: true, distributionId: true, actionType: true, quantity: true, recordedAt: true } },
};

const DISTRIBUTION_INCLUDE = {
  class: { select: { id: true, name: true, studentCapacity: true } },
  user: { select: { id: true, name: true, username: true, email: true } },
  menu: { select: { id: true, menuItems: true, date: true, totalProduced: true, safeUntil: true, logisticsStatus: true } },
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

async function validateSession(tx, rawToken) {
  const tokenHash = createHash("sha256").update(rawToken).digest("hex");
  const session = await tx.qrSession.findFirst({
    where: { qrToken: tokenHash, usedAt: null },
    select: { id: true, date: true, generatedBy: true, expiresAt: true },
  });
  if (!session) {
    const used = await tx.qrSession.findFirst({ where: { qrToken: tokenHash }, select: { id: true } });
    throw new AppError(401, used ? "This QR token has already been used." : "The QR session is invalid.");
  }
  if (session.expiresAt <= new Date()) throw new AppError(401, "The QR session has expired.");
  return session;
}

async function findRequester(tx, user, requesterId) {
  if (user.role === "SISWA") {
    if (requesterId !== undefined && requesterId !== user.id) {
      throw new AppError(403, "Students can only request meals for themselves.");
    }
    return tx.user.findUnique({
      where: { id: user.id },
      select: { id: true, name: true, role: true, classId: true },
    });
  }

  if (requesterId === undefined) throw new AppError(400, "requester_id is required when staff create a request.");
  if (requesterId === user.id) throw new AppError(403, "Staff cannot scan for themselves. Ask another staff member to scan your meal.");

  const requester = await tx.user.findUnique({
    where: { id: requesterId },
    select: { id: true, name: true, role: true, classId: true },
  });
  if (!requester) throw new AppError(404, "The requester account was not found.");
  if (requester.role === "ADMIN_DAPUR") {
    throw new AppError(403, "Admin Dapur accounts cannot receive school MBG meals.");
  }
  if (requester.role === "STAFF_SEKOLAH" && requester.id === user.id) {
    throw new AppError(403, "Staff cannot scan for themselves. Ask another staff member to scan your meal.");
  }
  return requester;
}

export function createRequest(user, input) {
  return prisma.$transaction(async (tx) => {
    const session = await validateSession(tx, input.qr_token);
    const requester = await findRequester(tx, user, input.requester_id);
    if (!requester) throw new AppError(401, "The requester account was not found.");

    const isStudent = requester.role === "SISWA";
    if (!isStudent && requester.role !== "STAFF_SEKOLAH") {
      throw new AppError(403, "Only students and staff can receive MBG meals.");
    }

    const classId = isStudent ? requester.classId : null;
    if (isStudent && !classId) throw new AppError(409, "This student is not linked to a class.");
    if (!isStudent && input.quantity !== 1) {
      throw new AppError(400, "A staff meal request must have quantity 1.");
    }
    if (input.class_id !== undefined && input.class_id !== classId) {
      throw new AppError(400, "class_id does not match the requester's class.");
    }
    if (requester.role === "STAFF_SEKOLAH" && session.generatedBy === requester.id) {
      throw new AppError(403, "Staff cannot use their own QR code. Ask another staff member to generate the QR.");
    }

    const menu = await tx.dailyMenu.findUnique({
      where: { date: session.date },
      select: { id: true },
    });
    if (!menu) throw new AppError(404, "No menu was found for the QR session date.");

    // Single-use guard: only one concurrent submission can claim this token.
    const claimed = await tx.qrSession.updateMany({
      where: { id: session.id, usedAt: null },
      data: { usedAt: new Date() },
    });
    if (claimed.count === 0) throw new AppError(401, "This QR token has already been used.");

    let request;
    try {
      request = await tx.distributionRequest.create({
        data: {
          qrSessionId: session.id,
          requesterId: requester.id,
          classId,
          scannedById: user.id,
          type: input.type,
          quantity: input.quantity,
        },
        include: REQUEST_INCLUDE,
      });
    } catch (error) {
      if (error.code === "P2002") {
        throw new AppError(409, "A request for this QR code is already waiting for approval.");
      }
      throw error;
    }
    return { request };
  });
}

function requestFilters(query) {
  return {
    ...(query.status ? { status: query.status } : {}),
    ...(query.type ? { type: query.type } : {}),
    ...(query.date ? { qrSession: { date: query.date } } : {}),
  };
}

export async function listStaffRequests(user, query) {
  const requests = await prisma.distributionRequest.findMany({
    where: {
      ...(query.status ? { status: query.status } : {}),
      ...(query.type ? { type: query.type } : {}),
      qrSession: {
        generatedBy: user.id,
        ...(query.date ? { date: query.date } : {}),
      },
    },
    orderBy: { createdAt: "desc" },
    take: query.limit,
    include: REQUEST_INCLUDE,
  });
  return { requests };
}

export async function listMyRequests(user, query) {
  const requests = await prisma.distributionRequest.findMany({
    where: { ...requestFilters(query), requesterId: user.id },
    orderBy: { createdAt: "desc" },
    take: query.limit,
    include: REQUEST_INCLUDE,
  });
  return { requests };
}

/** Every request made by the signed-in student's class, so the home page can show class activity. */
export async function listClassRequests(user, query) {
  if (!user.classId) return { requests: [] };
  const requests = await prisma.distributionRequest.findMany({
    where: { ...requestFilters(query), classId: user.classId },
    orderBy: { createdAt: "desc" },
    take: query.limit,
    include: REQUEST_INCLUDE,
  });
  return { requests };
}

async function lockPendingRequest(tx, id) {
  const [locked] = await tx.$queryRaw`SELECT id FROM distribution_requests WHERE id = ${id} FOR UPDATE`;
  if (!locked) throw new AppError(404, "Distribution request not found.");

  const request = await tx.distributionRequest.findUnique({
    where: { id },
    include: {
      qrSession: { select: { id: true, date: true, generatedBy: true } },
      requester: { select: { id: true, name: true, role: true, classId: true } },
      class: { select: { id: true, name: true, studentCapacity: true } },
    },
  });
  if (!request) throw new AppError(404, "Distribution request not found.");
  if (request.status !== "PENDING") throw new AppError(409, "This request has already been reviewed.");
  return request;
}

function lockMenu(tx, date) {
  return tx.$queryRaw`SELECT id, total_produced FROM daily_menus WHERE date = ${date}::date FOR UPDATE`.then(([row]) => {
    if (!row) throw new AppError(404, "No menu was found for the QR session date.");
    return row;
  });
}

async function upsertDistribution(tx, { classId, userId, menuId, date }) {
  const distribution = classId
    ? await tx.distribution.upsert({
      where: { classId_date: { classId, date } },
      create: { classId, menuId, date },
      update: {},
      select: { id: true },
    })
    : await tx.distribution.upsert({
      where: { userId_date: { userId, date } },
      create: { userId, menuId, date },
      update: {},
      select: { id: true },
    });

  await tx.$queryRaw`SELECT id FROM distributions WHERE id = ${distribution.id} FOR UPDATE`;
  const locked = await tx.distribution.findUnique({ where: { id: distribution.id } });
  if (!locked) throw new AppError(409, "The distribution could not be locked.");
  return locked;
}

export function approveRequest(user, id) {
  return prisma.$transaction(async (tx) => {
    const request = await lockPendingRequest(tx, id);
    if (request.qrSession.generatedBy !== user.id) {
      throw new AppError(403, "Only the staff member who generated this QR can review the request.");
    }

    const menu = await lockMenu(tx, request.qrSession.date);
    const isStudent = request.requester.role === "SISWA";
    if (!isStudent && request.requester.role !== "STAFF_SEKOLAH") {
      throw new AppError(409, "The requester is no longer allowed to receive MBG meals.");
    }
    if (isStudent && !request.classId) throw new AppError(409, "The request is not linked to a class.");
    if (!isStudent && request.quantity !== 1) throw new AppError(409, "A staff meal request must have quantity 1.");

    const classId = isStudent ? request.classId : null;
    const userId = isStudent ? null : request.requesterId;
    let capacity;
    if (isStudent) {
      const [classRow] = await tx.$queryRaw`SELECT student_capacity FROM classes WHERE id = ${classId} FOR UPDATE`;
      if (!classRow) throw new AppError(404, "Class not found.");
      capacity = classRow.student_capacity;
    } else {
      capacity = 1;
    }

    let distribution;
    if (request.type === "PICKUP") {
      distribution = await upsertDistribution(tx, {
        classId,
        userId,
        menuId: menu.id,
        date: request.qrSession.date,
      });

      if (distribution.totalReturned > 0) {
        throw new AppError(409, "Pickups are closed because the return process has started.");
      }
      const totalPickedUp = distribution.totalPickedUp + request.quantity;
      if (totalPickedUp > capacity) {
        throw new AppError(409, `The pickup would exceed the capacity (${capacity}).`);
      }

      const aggregate = await tx.distribution.aggregate({
        where: { date: request.qrSession.date },
        _sum: { totalPickedUp: true },
      });
      const alreadyPickedUp = aggregate._sum.totalPickedUp ?? 0;
      if (alreadyPickedUp + request.quantity > Number(menu.total_produced)) {
        throw new AppError(409, "The daily MBG total has been reached; this pickup cannot be approved.");
      }

      distribution = await tx.distribution.update({
        where: { id: distribution.id },
        data: {
          totalPickedUp,
          status: totalPickedUp === capacity ? "FULFILLED" : "PARTIAL",
          logs: {
            create: {
              qrSessionId: request.qrSessionId,
              userId: request.requesterId,
              requestId: request.id,
              actionType: "PICKUP",
              quantity: request.quantity,
            },
          },
        },
        include: DISTRIBUTION_INCLUDE,
      });
    } else {
      distribution = isStudent
        ? await tx.distribution.findUnique({ where: { classId_date: { classId, date: request.qrSession.date } } })
        : await tx.distribution.findUnique({ where: { userId_date: { userId, date: request.qrSession.date } } });
      if (!distribution) throw new AppError(409, "There is no pickup to return for this recipient.");
      await tx.$queryRaw`SELECT id FROM distributions WHERE id = ${distribution.id} FOR UPDATE`;
      distribution = await tx.distribution.findUnique({ where: { id: distribution.id } });
      if (!distribution) throw new AppError(409, "The distribution could not be locked.");

      const totalReturned = distribution.totalReturned + request.quantity;
      if (totalReturned > distribution.totalPickedUp) {
        throw new AppError(409, "The return quantity cannot exceed the quantity picked up.");
      }
      const settled = totalReturned === distribution.totalPickedUp;
      const status = settled
        ? "RETURNED"
        : distribution.status === "DISCREPANCY" ? "DISCREPANCY" : "PARTIALLY_RETURNED";

      distribution = await tx.distribution.update({
        where: { id: distribution.id },
        data: {
          totalReturned,
          status,
          logs: {
            create: {
              qrSessionId: request.qrSessionId,
              userId: request.requesterId,
              requestId: request.id,
              actionType: "RETURN",
              quantity: request.quantity,
            },
          },
        },
        include: DISTRIBUTION_INCLUDE,
      });
    }

    const reviewed = await tx.distributionRequest.update({
      where: { id: request.id },
      data: { status: "APPROVED", reviewedById: user.id, reviewedAt: new Date() },
      include: REQUEST_INCLUDE,
    });
    return { request: reviewed, distribution };
  });
}

export function rejectRequest(user, id, rejectionReason) {
  return prisma.$transaction(async (tx) => {
    const request = await lockPendingRequest(tx, id);
    if (request.qrSession.generatedBy !== user.id) {
      throw new AppError(403, "Only the staff member who generated this QR can review the request.");
    }

    const reviewed = await tx.distributionRequest.update({
      where: { id: request.id },
      data: {
        status: "REJECTED",
        reviewedById: user.id,
        reviewedAt: new Date(),
        rejectionReason,
      },
      include: REQUEST_INCLUDE,
    });
    return { request: reviewed };
  });
}
