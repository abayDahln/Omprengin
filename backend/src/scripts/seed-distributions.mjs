import { randomBytes, randomInt } from "node:crypto";
import { prisma } from "../config/database.js";

const TODAY = "2026-12-24";

const REJECTION_REASONS = [
  "Jumlah melebihi kapasitas kelas.",
  "Token sudah kedaluwarsa.",
  "Sisa porsi tidak mencukupi.",
];

function utcDate(iso) {
  return new Date(Date.UTC(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10))));
}
function at(date, hour, minute) {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), hour, minute));
}
const token = () => randomBytes(4).toString("hex").toUpperCase();

async function main() {
  console.log("=== Seed distribusi (hari lampau saja) ===");

  const admin = await prisma.user.findFirst({ where: { role: "ADMIN_DAPUR" } });
  const staff = await prisma.user.findMany({ where: { role: "STAFF_SEKOLAH" }, orderBy: { id: "asc" } });
  const classes = await prisma.class.findMany({ orderBy: { name: "asc" }, include: { users: { where: { role: "SISWA" }, select: { id: true } } } });
  if (!admin || !staff.length || !classes.length) {
    console.error("Gagal: admin/staff/kelas belum ada. Jalankan db:seed:users dan db:seed:menu dulu.");
    process.exit(1);
  }

  const todayDate = utcDate(TODAY);
  const pastMenus = await prisma.dailyMenu.findMany({ where: { date: { lt: todayDate } }, orderBy: { date: "asc" } });
  console.log("Hari lampau: " + pastMenus.length + " (" + pastMenus.map((m) => String(m.date).slice(0, 10)).join(", ") + ")");

  const from = pastMenus[0].date;
  const to = pastMenus[pastMenus.length - 1].date;
  await prisma.distributionLog.deleteMany({ where: { distribution: { date: { gte: from, lte: to } } } });
  await prisma.distributionRequest.deleteMany({ where: { qrSession: { date: { gte: from, lte: to } } } });
  await prisma.distribution.deleteMany({ where: { date: { gte: from, lte: to } } });
  await prisma.qrSession.deleteMany({ where: { date: { gte: from, lte: to } } });

  let distCount = 0, reqCount = 0, logCount = 0;

  for (const menu of pastMenus) {
    const date = menu.date;
    const iso = String(date).slice(0, 10);

    const pickupSession = await prisma.qrSession.create({
      data: { generatedBy: staff[randomInt(0, staff.length)].id, date, qrToken: token(), expiresAt: at(date, 16, 59) },
    });
    const returnSession = await prisma.qrSession.create({
      data: { generatedBy: staff[randomInt(0, staff.length)].id, date, qrToken: token(), expiresAt: at(date, 16, 59) },
    });

    await prisma.dailyMenu.update({
      where: { id: menu.id },
      data: { logisticsStatus: "CONTAINERS_RETURNED" },
    });

    for (let ci = 0; ci < classes.length; ci++) {
      const c = classes[ci];
      const capacity = c.studentCapacity || 36;
      const yangAmbil = capacity;

      const roll = (ci * 7 + Number(iso.slice(8, 10))) % 10;
      let totalPickedUp = yangAmbil;
      let totalReturned = yangAmbil;
      let status = "RETURNED";

      if (roll === 9) {
        totalPickedUp = 0; totalReturned = 0; status = "NOT_PICKED_UP";
      } else if (roll >= 7) {
        totalReturned = Math.max(0, yangAmbil - randomInt(2, 9));
        status = "PARTIALLY_RETURNED";
      } else if (roll === 6) {
        totalReturned = 0; status = "FULFILLED";
      } else if (roll === 5) {
        totalPickedUp = Math.max(1, Math.floor(yangAmbil * 0.6));
        totalReturned = 0; status = "PARTIAL";
      }

      const dist = await prisma.distribution.create({
        data: { classId: c.id, menuId: menu.id, date, totalPickedUp, totalReturned, status },
      });
      distCount++;

      const scanner = staff[randomInt(0, staff.length)];
      const siswa = c.users[0] || admin;

      if (totalPickedUp > 0) {
        const okReq = await prisma.distributionRequest.create({
          data: {
            qrSessionId: pickupSession.id, requesterId: siswa.id, classId: c.id, scannedById: scanner.id,
            type: "PICKUP", quantity: totalPickedUp, status: "APPROVED", reviewedById: admin.id,
            reviewedAt: at(date, randomInt(9, 11), randomInt(0, 59)),
          },
        });
        reqCount++;
        await prisma.distributionLog.create({
          data: {
            distributionId: dist.id, qrSessionId: pickupSession.id, userId: scanner.id, requestId: okReq.id,
            actionType: "PICKUP", quantity: totalPickedUp,
            recordedAt: at(date, randomInt(9, 11), randomInt(0, 59)),
          },
        });
        logCount++;
      }

      if (totalReturned > 0) {
        const retReq = await prisma.distributionRequest.create({
          data: {
            qrSessionId: returnSession.id, requesterId: siswa.id, classId: c.id, scannedById: scanner.id,
            type: "RETURN", quantity: totalReturned, status: "APPROVED", reviewedById: admin.id,
            reviewedAt: at(date, randomInt(12, 15), randomInt(0, 59)),
          },
        });
        reqCount++;
        await prisma.distributionLog.create({
          data: {
            distributionId: dist.id, qrSessionId: returnSession.id, userId: scanner.id, requestId: retReq.id,
            actionType: "RETURN", quantity: totalReturned,
            recordedAt: at(date, randomInt(12, 15), randomInt(0, 59)),
          },
        });
        logCount++;
      }

      const pendingRoll = (ci + Number(iso.slice(8, 10))) % 11;
      if (pendingRoll === 3) {
        await prisma.distributionRequest.create({
          data: {
            qrSessionId: pickupSession.id, requesterId: siswa.id, classId: c.id, scannedById: scanner.id,
            type: "PICKUP", quantity: randomInt(1, 4), status: "EXPIRED",
            reviewedById: admin.id, reviewedAt: at(date, 16, 59),
          },
        });
        reqCount++;
      } else if (pendingRoll === 7) {
        await prisma.distributionRequest.create({
          data: {
            qrSessionId: pickupSession.id, requesterId: siswa.id, classId: c.id, scannedById: scanner.id,
            type: "PICKUP", quantity: randomInt(1, 4), status: "REJECTED",
            reviewedById: admin.id, reviewedAt: at(date, randomInt(9, 15), randomInt(0, 59)),
            rejectionReason: REJECTION_REASONS[randomInt(0, REJECTION_REASONS.length)],
          },
        });
        reqCount++;
      } else if (pendingRoll === 9) {
        await prisma.distributionRequest.create({
          data: {
            qrSessionId: pickupSession.id, requesterId: siswa.id, classId: c.id, scannedById: scanner.id,
            type: "RETURN", quantity: randomInt(1, 3), status: "EXPIRED",
            reviewedById: admin.id, reviewedAt: at(date, 16, 59),
          },
        });
        reqCount++;
      }
    }

    for (const st of staff) {
      const dist = await prisma.distribution.create({
        data: { userId: st.id, menuId: menu.id, date, totalPickedUp: 1, totalReturned: 1, status: "RETURNED" },
      });
      distCount++;
      const req = await prisma.distributionRequest.create({
        data: {
          qrSessionId: pickupSession.id, requesterId: st.id, scannedById: admin.id,
          type: "PICKUP", quantity: 1, status: "APPROVED", reviewedById: admin.id,
          reviewedAt: at(date, randomInt(10, 12), randomInt(0, 59)),
        },
      });
      reqCount++;
      await prisma.distributionLog.create({
        data: {
          distributionId: dist.id, qrSessionId: pickupSession.id, userId: admin.id, requestId: req.id,
          actionType: "PICKUP", quantity: 1, recordedAt: at(date, randomInt(10, 12), randomInt(0, 59)),
        },
      });
      logCount++;
    }
  }

  const todayHasDist = await prisma.distribution.count({ where: { date: { gte: todayDate } } });
  const todayHasReq = await prisma.distributionRequest.count({ where: { qrSession: { date: { gte: todayDate } } } });
  const todayHasQr = await prisma.qrSession.count({ where: { date: { gte: todayDate } } });

  console.log("\nDibuat:");
  console.log("  distribusi : " + distCount);
  console.log("  request    : " + reqCount);
  console.log("  log        : " + logCount);
  console.log("  QR sesi    : " + (pastMenus.length * 2));
  console.log("\nHari ini & sesudahnya (harus 0):");
  console.log("  distribusi : " + todayHasDist);
  console.log("  request    : " + todayHasReq);
  console.log("  QR sesi    : " + todayHasQr);

  if (todayHasDist || todayHasReq || todayHasQr) {
    console.error("\nGAGAL: ada data di hari ini atau sesudahnya. Seed seharusnya hanya mengisi hari lampau.");
    await prisma.$disconnect();
    process.exit(1);
  }

  await prisma.$disconnect();
}

await main();
