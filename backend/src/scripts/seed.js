import { prisma } from "../config/database.js";
import { hashPassword } from "../utils/password.js";

const CLASS_CAPACITY = 36;
const DEMO_PASSWORD = "Omprengin123!";
const ADMIN_USERNAME = "admin";
const ADMIN_EMAIL = "admin@omprengin.local";
const STAFF_COUNT = 5;

const GRADE_LEVELS = [10, 11, 12];
const MAJORS = ["RPL", "BR", "BD", "MP", "ML", "AKL 1", "AKL 2"];

const classSlug = (name) => name.toLowerCase().replace(/[^a-z0-9]+/g, "-");
const classUsername = (name) => `kelas-${classSlug(name)}`;
const classEmail = (name) => `${classUsername(name)}@omprengin.local`;
const staffUsername = (number) => `staff-${number}`;
const staffEmail = (number) => `${staffUsername(number)}@omprengin.local`;

async function seedClasses() {
  let created = 0;
  let skipped = 0;

  for (const gradeLevel of GRADE_LEVELS) {
    for (const major of MAJORS) {
      const name = `${gradeLevel} ${major}`;
      const existing = await prisma.class.findUnique({ where: { name }, select: { id: true } });
      if (existing) {
        skipped += 1;
        continue;
      }

      await prisma.class.create({ data: { name, studentCapacity: CLASS_CAPACITY } });
      created += 1;
    }
  }

  return { created, skipped };
}

async function seedAdmin() {
  const existing = await prisma.user.findFirst({
    where: { OR: [{ username: ADMIN_USERNAME }, { email: ADMIN_EMAIL }] },
    select: { id: true },
  });
  if (existing) return 0;

  await prisma.user.create({
    data: {
      name: "Admin Dapur",
      username: ADMIN_USERNAME,
      email: ADMIN_EMAIL,
      passwordHash: await hashPassword(DEMO_PASSWORD),
      role: "ADMIN_DAPUR",
    },
  });
  return 1;
}

async function seedStaff() {
  let created = 0;
  let skipped = 0;

  for (let number = 1; number <= STAFF_COUNT; number += 1) {
    const username = staffUsername(number);
    const email = staffEmail(number);
    const existing = await prisma.user.findFirst({
      where: { OR: [{ username }, { email }] },
      select: { id: true },
    });
    if (existing) {
      skipped += 1;
      continue;
    }

    await prisma.user.create({
      data: {
        name: `Staff Sekolah ${number}`,
        username,
        email,
        passwordHash: await hashPassword(DEMO_PASSWORD),
        role: "STAFF_SEKOLAH",
      },
    });
    created += 1;
  }

  return { created, skipped };
}

async function seedStudents() {
  let created = 0;
  let skipped = 0;

  for (const gradeLevel of GRADE_LEVELS) {
    for (const major of MAJORS) {
      const name = `${gradeLevel} ${major}`;
      const targetClass = await prisma.class.findUnique({ where: { name }, select: { id: true } });
      if (!targetClass) throw new Error(`Class "${name}" was not found. Run the class seed first.`);

      const existing = await prisma.user.findFirst({ where: { classId: targetClass.id }, select: { id: true } });
      if (existing) {
        skipped += 1;
        continue;
      }

      await prisma.user.create({
        data: {
          name: `Siswa ${name}`,
          username: classUsername(name),
          email: classEmail(name),
          passwordHash: await hashPassword(DEMO_PASSWORD),
          role: "SISWA",
          classId: targetClass.id,
        },
      });
      created += 1;
    }
  }

  return { created, skipped };
}

try {
  const classes = await seedClasses();
  const admin = await seedAdmin();
  const staff = await seedStaff();
  const students = await seedStudents();

  console.log(`Classes:  ${classes.created} created, ${classes.skipped} already existed.`);
  console.log(`Admin:    ${admin ? "created" : "already existed"} (${ADMIN_USERNAME} / ${ADMIN_EMAIL}).`);
  console.log(`Staff:    ${staff.created} created, ${staff.skipped} already existed.`);
  console.log(`Students: ${students.created} created, ${students.skipped} already existed.`);
  console.log(`\nDemo password: ${DEMO_PASSWORD}`);
  console.log(`- ADMIN_DAPUR   ${ADMIN_USERNAME} / ${ADMIN_EMAIL}`);
  for (let number = 1; number <= STAFF_COUNT; number += 1) {
    console.log(`- STAFF_SEKOLAH ${staffUsername(number)} / ${staffEmail(number)}`);
  }
  for (const gradeLevel of GRADE_LEVELS) {
    for (const major of MAJORS) {
      const name = `${gradeLevel} ${major}`;
      console.log(`- SISWA          ${classUsername(name)} / ${classEmail(name)}  (${name})`);
    }
  }
} finally {
  await prisma.$disconnect();
}
