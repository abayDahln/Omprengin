import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../config/database.js";
import { requireAuth, requireRole } from "../../middleware/auth.js";
import { todayDate } from "../../utils/date.js";
import { AppError, asyncRoute } from "../../utils/errors.js";

const router = Router();
const idParams = z.object({ id: z.coerce.number().int().positive() });

const classFields = {
  name: z.string().trim().min(1).max(100),
  // Keep the value inside PostgreSQL's int range and physically plausible for one school.
  student_capacity: z.coerce.number().int().positive().max(100_000),
};

// Public so the registration form can list the existing classes before login.
router.get("/", asyncRoute(async (_req, res) => {
  const classes = await prisma.class.findMany({
    orderBy: { name: "asc" },
    select: { id: true, name: true, studentCapacity: true },
  });
  res.json({ classes });
}));

router.post("/", requireAuth, requireRole("STAFF_SEKOLAH"), asyncRoute(async (req, res) => {
  const input = z.object(classFields).parse(req.body);
  const created = await prisma.class.create({
    data: { name: input.name, studentCapacity: input.student_capacity },
    select: { id: true, name: true, studentCapacity: true },
  });
  res.status(201).json({ class: created });
}));

router.patch("/:id", requireAuth, requireRole("STAFF_SEKOLAH"), asyncRoute(async (req, res) => {
  const { id } = idParams.parse(req.params);
  const input = z.object(classFields).partial().refine(
    (value) => Object.keys(value).length > 0,
    "Send at least one field to update.",
  ).parse(req.body);

  const updated = await prisma.$transaction(async (tx) => {
    // Approvals lock the class row too, so capacity changes cannot race with pickups.
    await tx.$queryRaw`SELECT id FROM classes WHERE id = ${id} FOR UPDATE`;
    const existing = await tx.class.findUnique({
      where: { id },
      select: { id: true, studentCapacity: true },
    });
    if (!existing) throw new AppError(404, "Class not found.");

    if (input.student_capacity !== undefined) {
      const distribution = await tx.distribution.findUnique({
        where: { classId_date: { classId: id, date: todayDate() } },
        select: { totalPickedUp: true },
      });
      if (distribution && input.student_capacity < distribution.totalPickedUp) {
        throw new AppError(409, `The capacity cannot be lower than the ${distribution.totalPickedUp} portions already picked up today.`);
      }
    }

    return tx.class.update({
      where: { id },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.student_capacity !== undefined ? { studentCapacity: input.student_capacity } : {}),
      },
      select: { id: true, name: true, studentCapacity: true },
    });
  });

  res.json({ class: updated });
}));

export default router;
