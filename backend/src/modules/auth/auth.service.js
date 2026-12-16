import { prisma } from "../../config/database.js";
import { issueToken } from "../../middleware/auth.js";
import { removeAvatarImage, saveAvatarImage } from "../../utils/avatar-images.js";
import { AppError } from "../../utils/errors.js";
import { hashPassword, needsRehash, verifyAgainstDummy, verifyPassword } from "../../utils/password.js";

const USER_SELECT = {
  id: true,
  name: true,
  username: true,
  email: true,
  avatarUrl: true,
  role: true,
  classId: true,
  class: { select: { id: true, name: true, studentCapacity: true } },
  createdAt: true,
};

/**
 * Public registration is for students only. The class must already exist; there is
 * no way to register as staff or admin through the public API. Email is deliberately
 * not collected here; students add it later through the profile endpoint.
 */
export async function registerStudent({ name, username, password, class_id }) {
  const targetClass = await prisma.class.findUnique({
    where: { id: class_id },
    select: { id: true },
  });
  if (!targetClass) throw new AppError(400, "The selected class does not exist.");

  const user = await prisma.user.create({
    data: {
      name,
      username,
      passwordHash: await hashPassword(password),
      role: "SISWA",
      classId: class_id,
    },
    select: USER_SELECT,
  });
  return { user, token: issueToken(user) };
}

/**
 * Verifies credentials and returns the safe user object plus a JWT.
 * The identifier can be either the username or the optional email. The password
 * hash is always computed, even for unknown accounts, so response time does not
 * reveal which identifiers are registered.
 */
export async function loginUser({ identifier, password }) {
  const user = await prisma.user.findFirst({
    where: { OR: [{ username: identifier }, { email: identifier }] },
    include: { class: { select: { id: true, name: true, studentCapacity: true } } },
  });
  const valid = user ? await verifyPassword(password, user.passwordHash) : await verifyAgainstDummy(password);
  if (!valid) throw new AppError(401, "Invalid username/email or password.");

  // Upgrade hashes created with older scrypt parameters; a failed upgrade must not block login.
  if (needsRehash(user.passwordHash)) {
    try {
      const passwordHash = await hashPassword(password);
      // Conditional on the old hash so a concurrent password change cannot be overwritten.
      await prisma.user.updateMany({
        where: { id: user.id, passwordHash: user.passwordHash },
        data: { passwordHash },
      });
    } catch (error) {
      console.warn("Failed to upgrade password hash:", error.message);
    }
  }

  const safeUser = {
    id: user.id,
    name: user.name,
    username: user.username,
    email: user.email,
    avatarUrl: user.avatarUrl,
    role: user.role,
    classId: user.classId,
    class: user.class,
    createdAt: user.createdAt,
  };
  return { user: safeUser, token: issueToken(user) };
}

export async function getProfile(userId) {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: USER_SELECT });
  if (!user) throw new AppError(401, "The user account was not found.");
  return { user };
}

/**
 * Name, username, and email are editable from the authenticated user's own profile.
 * Only the fields present in the request are touched. Email is optional: sending
 * null or an empty string clears it. Role and class stay managed by the school.
 */
export async function updateProfile(userId, { name, username, email }) {
  const data = {};
  if (name !== undefined) data.name = name;
  if (username !== undefined) data.username = username;
  if (email !== undefined) data.email = email ?? null;

  try {
    const user = await prisma.user.update({
      where: { id: userId },
      data,
      select: USER_SELECT,
    });
    return { user };
  } catch (error) {
    if (error.code === "P2002") {
      const target = Array.isArray(error.meta?.target) ? error.meta.target : [];
      if (target.includes("username")) throw new AppError(409, "That username is already in use.");
      throw new AppError(409, "That email is already in use.");
    }
    throw error;
  }
}

/** Replaces the caller's profile photo and deletes the previous file. */
export async function updateAvatar(userId, buffer) {
  const avatarUrl = await saveAvatarImage(buffer);
  const current = await prisma.user.findUnique({ where: { id: userId }, select: { avatarUrl: true } });
  const previous = current?.avatarUrl ?? null;

  let user;
  try {
    user = await prisma.user.update({
      where: { id: userId },
      data: { avatarUrl },
      select: USER_SELECT,
    });
  } catch (error) {
    await removeAvatarImage(avatarUrl);
    throw error;
  }

  if (previous && previous !== avatarUrl) await removeAvatarImage(previous);
  return { user };
}

/** Clears the caller's profile photo and deletes the stored file. */
export async function deleteAvatar(userId) {
  const current = await prisma.user.findUnique({ where: { id: userId }, select: { avatarUrl: true } });
  const previous = current?.avatarUrl ?? null;
  const user = await prisma.user.update({
    where: { id: userId },
    data: { avatarUrl: null },
    select: USER_SELECT,
  });
  if (previous) await removeAvatarImage(previous);
  return { user };
}

export async function changePassword(userId, { current_password, new_password }) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, passwordHash: true },
  });
  if (!user) throw new AppError(401, "The user account was not found.");
  if (!(await verifyPassword(current_password, user.passwordHash))) {
    throw new AppError(401, "The current password is incorrect.");
  }

  const updated = await prisma.user.update({
    where: { id: user.id },
    data: {
      passwordHash: await hashPassword(new_password),
      // Invalidate every token issued before this password change.
      tokenVersion: { increment: 1 },
    },
    select: { id: true, role: true, tokenVersion: true },
  });
  return { token: issueToken(updated) };
}

/** Revokes every token for the account by invalidating its token version. */
export async function logoutUser(userId) {
  await prisma.user.update({
    where: { id: userId },
    data: { tokenVersion: { increment: 1 } },
    select: { id: true },
  });
}
