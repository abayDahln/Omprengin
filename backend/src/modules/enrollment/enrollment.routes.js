import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../config/database.js";
import { requireAuth, requireRole } from "../../middleware/auth.js";
import { AppError, asyncRoute } from "../../utils/errors.js";
import { activeEnrollmentFor } from "../../utils/domain.js";

const router = Router();

router.get("/", requireAuth, requireRole("SUPERVISOR"), asyncRoute(async (req, res) => {
  const { class_id: classId } = z.object({
    class_id: z.coerce.number().int().positive(),
  }).parse(req.query);
  // Bounded by class size (tens of rows), so no pagination is needed.
  const enrollments = await prisma.classEnrollment.findMany({
    where: { classId, status: "ACTIVE" },
    orderBy: { user: { name: "asc" } },
    select: {
      id: true,
      status: true,
      user: { select: { id: true, name: true, email: true } },
      class: { select: { id: true, name: true, academicYear: true } },
    },
  });
  res.json({ enrollments });
}));

router.post("/promote", requireAuth, requireRole("SUPERVISOR"), asyncRoute(async (req, res) => {
  const { user_id: userId, to_class_id: toClassId } = z.object({
    user_id: z.coerce.number().int().positive(),
    to_class_id: z.coerce.number().int().positive(),
  }).parse(req.body);

  const enrollment = await prisma.$transaction(async (tx) => {
    const user = await tx.user.findUnique({ where: { id: userId }, select: { role: true } });
    if (!user || user.role !== "STUDENT") throw new AppError(404, "Student account not found.");

    const active = await activeEnrollmentFor(tx, userId);
    if (active.classId === toClassId) throw new AppError(400, "The target class is already the student's active class.");

    // Close the old enrollment first: a partial unique index allows only one ACTIVE row per student,
    // so this also serializes concurrent promotions without an explicit lock.
    await tx.classEnrollment.update({ where: { id: active.id }, data: { status: "COMPLETED" } });
    return tx.classEnrollment.upsert({
      where: { classId_userId: { classId: toClassId, userId } },
      create: { userId, classId: toClassId, status: "ACTIVE" },
      update: { status: "ACTIVE" },
      include: { class: true },
    });
  });

  res.status(201).json({ enrollment });
}));

export default router;
