import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../config/database.js";
import { requireAuth, requireRole } from "../../middleware/auth.js";
import { AppError, asyncRoute } from "../../utils/errors.js";
import { usernameField } from "../../utils/identity.js";
import { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH, hashPassword } from "../../utils/password.js";

const router = Router();
const idParams = z.object({ id: z.coerce.number().int().positive() });
const passwordField = z.string().min(PASSWORD_MIN_LENGTH).max(PASSWORD_MAX_LENGTH);

const STUDENT_SELECT = {
  id: true,
  name: true,
  username: true,
  email: true,
  role: true,
  classId: true,
  class: { select: { id: true, name: true, studentCapacity: true } },
  createdAt: true,
};

router.get("/", requireAuth, requireRole("STAFF_SEKOLAH"), asyncRoute(async (req, res) => {
  const query = z.object({
    class_id: z.coerce.number().int().positive().optional(),
    q: z.string().trim().max(100).optional(),
    // Bounded pagination keeps the response small when a school has thousands of students.
    limit: z.coerce.number().int().min(1).max(500).default(100),
    offset: z.coerce.number().int().min(0).default(0),
  }).parse(req.query);

  const where = {
    role: "SISWA",
    ...(query.class_id ? { classId: query.class_id } : {}),
    ...(query.q ? {
      OR: [
        { name: { contains: query.q, mode: "insensitive" } },
        { username: { contains: query.q, mode: "insensitive" } },
        { email: { contains: query.q, mode: "insensitive" } },
      ],
    } : {}),
  };

  const [students, total] = await prisma.$transaction([
    prisma.user.findMany({
      where,
      orderBy: [{ class: { name: "asc" } }, { name: "asc" }],
      select: STUDENT_SELECT,
      take: query.limit,
      skip: query.offset,
    }),
    prisma.user.count({ where }),
  ]);
  res.json({ students, total });
}));

router.get("/:id", requireAuth, requireRole("STAFF_SEKOLAH"), asyncRoute(async (req, res) => {
  const { id } = idParams.parse(req.params);
  const student = await prisma.user.findFirst({
    where: { id, role: "SISWA" },
    select: STUDENT_SELECT,
  });
  if (!student) throw new AppError(404, "Student not found.");
  res.json({ student });
}));

router.post("/", requireAuth, requireRole("STAFF_SEKOLAH"), asyncRoute(async (req, res) => {
  const input = z.object({
    name: z.string().trim().min(1).max(160),
    username: usernameField,
    password: passwordField,
    class_id: z.coerce.number().int().positive(),
  }).parse(req.body);

  const targetClass = await prisma.class.findUnique({
    where: { id: input.class_id },
    select: { id: true },
  });
  if (!targetClass) throw new AppError(404, "Class not found.");

  const student = await prisma.user.create({
    data: {
      name: input.name,
      username: input.username,
      passwordHash: await hashPassword(input.password),
      role: "SISWA",
      classId: input.class_id,
    },
    select: STUDENT_SELECT,
  });
  res.status(201).json({ student });
}));

router.patch("/:id", requireAuth, requireRole("STAFF_SEKOLAH"), asyncRoute(async (req, res) => {
  const { id } = idParams.parse(req.params);
  const input = z.object({
    name: z.string().trim().min(1).max(160).optional(),
    username: usernameField.optional(),
    password: passwordField.optional(),
    class_id: z.coerce.number().int().positive().optional(),
  }).refine(
    (value) => Object.keys(value).length > 0,
    "Send at least one field to update.",
  ).parse(req.body);

  const existing = await prisma.user.findFirst({
    where: { id, role: "SISWA" },
    select: { id: true },
  });
  if (!existing) throw new AppError(404, "Student not found.");

  if (input.class_id !== undefined) {
    const targetClass = await prisma.class.findUnique({
      where: { id: input.class_id },
      select: { id: true },
    });
    if (!targetClass) throw new AppError(404, "Class not found.");
  }

  const student = await prisma.user.update({
    where: { id },
    data: {
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.username !== undefined ? { username: input.username } : {}),
      ...(input.class_id !== undefined ? { classId: input.class_id } : {}),
      ...(input.password !== undefined ? {
        passwordHash: await hashPassword(input.password),
        // A staff password reset must revoke tokens issued with the old password.
        tokenVersion: { increment: 1 },
      } : {}),
    },
    select: STUDENT_SELECT,
  });
  res.json({ student });
}));

export default router;
