import { prisma } from "../config/database.js";
import { hashPassword } from "../utils/password.js";
import { ADMIN, STAFF, STUDENTS_BY_CLASS, DEMO_PASSWORD } from "./data/user-data.mjs";
import { CLASS_DEFS, CLASS_CAPACITY } from "./data/menu-data.mjs";

const emailFor = (username) => `${username}@omprengin.local`;

async function ensureClasses() {
  let created = 0;
  for (const name of CLASS_DEFS) {
    const found = await prisma.class.findFirst({ where: { name }, select: { id: true } });
    if (found) continue;
    await prisma.class.create({ data: { name, studentCapacity: CLASS_CAPACITY } });
    created++;
  }
  return created;
}

async function upsertUser({ name, username, role, classId }) {
  const email = emailFor(username);
  const existing = await prisma.user.findFirst({ where: { OR: [{ username }, { email }] }, select: { id: true } });
  if (existing) {
    await prisma.user.update({
      where: { id: existing.id },
      data: {
        name,
        role,
        classId: classId ?? null,
        passwordHash: await hashPassword(DEMO_PASSWORD),
        tokenVersion: { increment: 1 },
      },
    });
    return "updated";
  }
  await prisma.user.create({
    data: { name, username, email, role, classId: classId ?? null, passwordHash: await hashPassword(DEMO_PASSWORD) },
  });
  return "created";
}

(async () => {
  console.log("=== Seed akun Omprengin ===");
  console.log("Password semua akun: " + DEMO_PASSWORD);

  const adminRes = await upsertUser({ name: ADMIN.name, username: ADMIN.username, role: "ADMIN_DAPUR" });
  console.log("Admin: " + ADMIN.name + " (" + ADMIN.username + ") " + adminRes);

  const kelasDibuat = await ensureClasses();
  if (kelasDibuat) console.log("Kelas: " + kelasDibuat + " dibuat");

  let staffCreated = 0, staffUpdated = 0;
  for (const s of STAFF) {
    const r = await upsertUser({ name: s.name, username: s.username, role: "STAFF_SEKOLAH" });
    if (r === "created") staffCreated++; else staffUpdated++;
  }
  console.log("Staff: " + staffCreated + " dibuat, " + staffUpdated + " diperbarui (total " + STAFF.length + ")");

  let stuCreated = 0, stuUpdated = 0, missingClass = [];
  for (const group of STUDENTS_BY_CLASS) {
    const cls = await prisma.class.findUnique({ where: { name: group.class }, select: { id: true } });
    if (!cls) { missingClass.push(group.class); continue; }
    for (const s of group.students) {
      const r = await upsertUser({ name: s.name, username: s.username, role: "SISWA", classId: cls.id });
      if (r === "created") stuCreated++; else stuUpdated++;
    }
  }
  console.log("Siswa: " + stuCreated + " dibuat, " + stuUpdated + " diperbarui");
  if (missingClass.length) console.log("  (kelas tidak ditemukan: " + missingClass.join(", ") + ")");

  const byRole = await prisma.user.groupBy({ by: ["role"], _count: { _all: true } });
  console.log("\nRingkasan akun:");
  for (const r of byRole) console.log("  " + r.role.padEnd(16) + r._count._all);

  const siswaTanpaKelas = await prisma.user.count({ where: { role: "SISWA", classId: null } });
  if (siswaTanpaKelas) console.log("  PERINGATAN: " + siswaTanpaKelas + " siswa tanpa kelas");

  const totalSiswaExpected = STUDENTS_BY_CLASS.reduce((n, g) => n + g.students.length, 0);
  const totalSiswaActual = await prisma.user.count({ where: { role: "SISWA" } });
  if (totalSiswaActual !== totalSiswaExpected) {
    console.error("\nGAGAL: siswa di database " + totalSiswaActual + ", seharusnya " + totalSiswaExpected + ".");
    await prisma.$disconnect();
    process.exit(1);
  }
  console.log("  siswa: " + totalSiswaActual + "/" + totalSiswaExpected + " sesuai");

  console.log("\nContoh login:");
  console.log("  ADMIN_DAPUR    admin / " + DEMO_PASSWORD);
  console.log("  STAFF_SEKOLAH  " + STAFF[0].username + " / " + DEMO_PASSWORD + "  (" + STAFF[0].name + ")");
  const first = STUDENTS_BY_CLASS[2].students[0];
  console.log("  SISWA          " + first.username + " / " + DEMO_PASSWORD + "  (" + first.name + ", " + STUDENTS_BY_CLASS[2].class + ")");

  await prisma.$disconnect();
})();
