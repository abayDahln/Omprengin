import { prisma } from "../../config/database.js";
import { issueToken } from "../../middleware/auth.js";
import { AppError } from "../../utils/errors.js";
import { hashPassword, verifyAgainstDummy, verifyPassword } from "../../utils/password.js";

// Public registration may only create meal recipients. Teachers and staff have no class
// and no elevated privileges, so self-registration is safe; supervisor and kitchen admin
// accounts are created only through `npm run user:create`.
export const PUBLIC_ROLES = { student: "STUDENT", teacher: "TEACHER", staff: "STAFF" };

/**
 * Creates a recipient account and (for students) its active class enrollment.
 * Returns the safe user object plus a freshly issued JWT.
 */
export async function registerUser(input) {
  if (input.class_id) {
    const targetClass = await prisma.class.findUnique({ where: { id: input.class_id }, select: { id: true } });
    if (!targetClass) throw new AppError(400, "Class not found.");
  }

  const passwordHash = await hashPassword(input.password);
  const user = await prisma.user.create({
    data: {
      name: input.name,
      email: input.email,
      passwordHash,
      role: PUBLIC_ROLES[input.role],
      ...(input.class_id ? { enrollments: { create: { classId: input.class_id, status: "ACTIVE" } } } : {}),
    },
    select: { id: true, name: true, email: true, role: true },
  });

  return { user, token: issueToken(user) };
}

/**
 * Verifies credentials and returns the safe user object plus a JWT.
 * The password hash is always computed, even for unknown emails, so response
 * time does not reveal which addresses are registered.
 */
export async function loginUser({ email, password }) {
  const user = await prisma.user.findUnique({ where: { email } });
  const valid = user ? await verifyPassword(password, user.passwordHash) : await verifyAgainstDummy(password);
  if (!valid) throw new AppError(401, "Invalid email or password.");

  const safeUser = { id: user.id, name: user.name, email: user.email, role: user.role };
  return { user: safeUser, token: issueToken(safeUser) };
}
