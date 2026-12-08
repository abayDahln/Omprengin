import { Router } from "express";
import { z } from "zod";
import { requireAuth, requireRole } from "../../middleware/auth.js";
import { asyncRoute } from "../../utils/errors.js";
import { closeDay, getClassDistribution, getRecap } from "./distribution.service.js";

const router = Router();

const recapQuery = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  class_id: z.coerce.number().int().positive().optional(),
});

router.get("/my-class", requireAuth, requireRole("SISWA"), asyncRoute(async (req, res) => {
  res.json(await getClassDistribution(req.user));
}));

// Admin Dapur reads the same recap without the write actions (close-day stays Staff-only).
router.get("/recap", requireAuth, requireRole("STAFF_SEKOLAH", "ADMIN_DAPUR"), asyncRoute(async (req, res) => {
  const query = recapQuery.parse(req.query);
  res.json(await getRecap(query.date, query.class_id));
}));

router.post("/close-day", requireAuth, requireRole("STAFF_SEKOLAH"), asyncRoute(async (req, res) => {
  const { date } = z.object({ date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional() }).parse(req.body ?? {});
  res.json(await closeDay(date));
}));

export default router;
