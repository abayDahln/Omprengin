import { Router } from "express";
import { z } from "zod";
import { requireAuth, requireRole } from "../../middleware/auth.js";
import { asyncRoute } from "../../utils/errors.js";
import { getClassDistribution, getRecap } from "./distribution.service.js";

const router = Router();

const recapQuery = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  class_id: z.coerce.number().int().positive().optional(),
});

router.get("/my-class", requireAuth, requireRole("SISWA"), asyncRoute(async (req, res) => {
  res.json(await getClassDistribution(req.user));
}));

// Staff Sekolah and Admin Dapur both read the same recap.
router.get("/recap", requireAuth, requireRole("STAFF_SEKOLAH", "ADMIN_DAPUR"), asyncRoute(async (req, res) => {
  const query = recapQuery.parse(req.query);
  res.json(await getRecap(query.date, query.class_id));
}));

export default router;
