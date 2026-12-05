import { prisma } from "../config/database.js";
import { hashPassword } from "../utils/password.js";

const roleMap = new Map([
  ["student", "STUDENT"],
  ["teacher", "TEACHER"],
  ["staff", "STAFF"],
  ["supervisor", "SUPERVISOR"],
  ["kitchen_admin", "KITCHEN_ADMIN"],
]);

try {
  const name = process.env.NEW_USER_NAME?.trim();
  const email = process.env.NEW_USER_EMAIL?.trim().toLowerCase();
  const password = process.env.NEW_USER_PASSWORD;
  const role = roleMap.get(process.env.NEW_USER_ROLE ?? "");
  if (!name || !email || !password || !role || password.length < 8 || password.length > 200) {
    throw new Error("Set NEW_USER_NAME, NEW_USER_EMAIL, NEW_USER_PASSWORD (8-200 characters), and NEW_USER_ROLE.");
  }

  const user = await prisma.user.create({
    data: { name, email, passwordHash: await hashPassword(password), role },
    select: { id: true, name: true, email: true, role: true },
  });
  console.log(JSON.stringify(user, null, 2));
} finally {
  await prisma.$disconnect();
}
