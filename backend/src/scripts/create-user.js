import { prisma } from "../config/database.js";
import {
  USERNAME_MAX_LENGTH,
  USERNAME_MIN_LENGTH,
  USERNAME_PATTERN,
  emailField,
  usernameField,
} from "../utils/identity.js";
import { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH, hashPassword } from "../utils/password.js";

const roleMap = new Map([
  ["admin_dapur", "ADMIN_DAPUR"],
  ["staff_sekolah", "STAFF_SEKOLAH"],
  ["siswa", "SISWA"],
]);

try {
  const name = process.env.NEW_USER_NAME?.trim();
  const username = process.env.NEW_USER_USERNAME?.trim().toLowerCase();
  const email = process.env.NEW_USER_EMAIL?.trim().toLowerCase() || null;
  const password = process.env.NEW_USER_PASSWORD;
  const role = roleMap.get(process.env.NEW_USER_ROLE ?? "");
  const classId = process.env.NEW_USER_CLASS_ID ? Number(process.env.NEW_USER_CLASS_ID) : null;
  if (
    !name
    || !username
    || !password
    || !role
    || password.length < PASSWORD_MIN_LENGTH
    || password.length > PASSWORD_MAX_LENGTH
  ) {
    throw new Error(`Set NEW_USER_NAME, NEW_USER_USERNAME, NEW_USER_PASSWORD (${PASSWORD_MIN_LENGTH}-${PASSWORD_MAX_LENGTH} characters), and NEW_USER_ROLE (admin_dapur, staff_sekolah, or siswa). NEW_USER_EMAIL is optional.`);
  }
  if (
    username.length < USERNAME_MIN_LENGTH
    || username.length > USERNAME_MAX_LENGTH
    || !USERNAME_PATTERN.test(username)
  ) {
    const parsed = usernameField.safeParse(username);
    throw new Error(parsed.success ? "The username is invalid." : parsed.error.issues[0].message);
  }
  if (email && !emailField.safeParse(email).success) {
    throw new Error("NEW_USER_EMAIL must be a valid email address.");
  }
  if (role === "SISWA") {
    if (!Number.isSafeInteger(classId) || classId <= 0) {
      throw new Error("Set NEW_USER_CLASS_ID to an existing class id for a student account.");
    }
    const targetClass = await prisma.class.findUnique({ where: { id: classId }, select: { id: true } });
    if (!targetClass) throw new Error(`Class id ${classId} was not found.`);
  }
  if (role !== "SISWA" && classId) {
    throw new Error("Admin Dapur and Staff Sekolah accounts must not set NEW_USER_CLASS_ID.");
  }

  const user = await prisma.user.create({
    data: { name, username, email, passwordHash: await hashPassword(password), role, classId },
    select: { id: true, name: true, username: true, email: true, role: true, classId: true },
  });
  console.log(JSON.stringify(user, null, 2));
} finally {
  await prisma.$disconnect();
}
