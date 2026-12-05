import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../config/database.js";
import { requireAuth, requireRole } from "../../middleware/auth.js";
import { asyncRoute } from "../../utils/errors.js";
import { jakartaToday, parseDateOnly } from "../../utils/date.js";
import { serializeMenu } from "../../utils/domain.js";

const router = Router();
const recapQuery = z.object({
  date: z.string().optional(),
  class_id: z.coerce.number().int().positive().optional(),
});

const total = (items) => items.reduce((sum, item) => ({
  count: sum.count + 1,
  picked_up: sum.picked_up + item.totalPickedUp,
  returned: sum.returned + item.totalReturned,
  missing: sum.missing + (item.totalPickedUp - item.totalReturned),
}), { count: 0, picked_up: 0, returned: 0, missing: 0 });

// Kitchen admins and school supervisors both monitor all classes (PRD personas).
router.get("/recap", requireAuth, requireRole("KITCHEN_ADMIN", "SUPERVISOR"), asyncRoute(async (req, res) => {
  const query = recapQuery.parse(req.query);
  const date = parseDateOnly(query.date ?? jakartaToday());
  // One row per class and per teacher/staff per day (unique indexes), so this stays small.
  const distributions = await prisma.distribution.findMany({
    where: { date, ...(query.class_id ? { classId: query.class_id } : {}) },
    orderBy: [{ class: { name: "asc" } }, { user: { name: "asc" } }],
    include: {
      class: { select: { id: true, name: true, gradeLevel: true, academicYear: true, studentCapacity: true } },
      user: { select: { id: true, name: true, role: true } },
      menu: { select: { id: true, menuName: true, totalProduced: true, logisticsStatus: true } },
    },
  });
  const classes = distributions.filter((item) => item.classId);
  const personal = distributions.filter((item) => item.userId);
  const all = total(distributions);
  res.json({
    date,
    summary: {
      picked_up: all.picked_up,
      returned: all.returned,
      missing: all.missing,
      classes: total(classes),
      teachers_and_staff: total(personal),
    },
    distributions: distributions.map((item) => ({ ...item, menu: serializeMenu(item.menu) })),
  });
}));

export default router;
