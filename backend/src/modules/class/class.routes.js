import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../config/database.js";
import { requireAuth, requireRole } from "../../middleware/auth.js";
import { asyncRoute } from "../../utils/errors.js";

const router = Router();

router.get("/", asyncRoute(async (_req, res) => {
  const classes = await prisma.class.findMany({
    orderBy: [{ academicYear: "desc" }, { gradeLevel: "asc" }, { name: "asc" }],
    select: { id: true, name: true, gradeLevel: true, academicYear: true, studentCapacity: true },
  });
  res.json({ classes });
}));

router.post("/", requireAuth, requireRole("SUPERVISOR"), asyncRoute(async (req, res) => {
  const input = z.object({
    name: z.string().trim().min(1).max(100),
    grade_level: z.coerce.number().int().positive(),
    academic_year: z.string().trim().min(4).max(20),
    student_capacity: z.coerce.number().int().positive(),
  }).parse(req.body);
  const created = await prisma.class.create({
    data: {
      name: input.name,
      gradeLevel: input.grade_level,
      academicYear: input.academic_year,
      studentCapacity: input.student_capacity,
    },
  });
  res.status(201).json({ class: created });
}));

export default router;
