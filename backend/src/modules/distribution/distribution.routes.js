import { Router } from "express";
import { z } from "zod";
import { requireAuth, requireRole } from "../../middleware/auth.js";
import { asyncRoute } from "../../utils/errors.js";
import { PERSONAL_ROLES } from "../../utils/domain.js";
import {
  closeDay,
  getClassDistribution,
  getPersonalDistribution,
  recordPickup,
  recordReturn,
} from "./distribution.service.js";

const router = Router();
const RECIPIENT_ROLES = ["STUDENT", ...PERSONAL_ROLES];

const actionSchema = z.object({
  qr_token: z.string().min(20).max(128),
  distribution_id: z.coerce.number().int().positive().optional(),
  quantity: z.coerce.number().int().positive().max(10_000).default(1),
});

router.get("/my-class", requireAuth, requireRole("STUDENT"), asyncRoute(async (req, res) => {
  res.json(await getClassDistribution(req.user.id));
}));

router.get("/mine", requireAuth, requireRole(...PERSONAL_ROLES), asyncRoute(async (req, res) => {
  res.json(await getPersonalDistribution(req.user.id));
}));

router.post("/claim", requireAuth, requireRole(...RECIPIENT_ROLES), asyncRoute(async (req, res) => {
  const distribution = await recordPickup(req.user, actionSchema.parse(req.body));
  res.status(201).json({ distribution });
}));

router.post("/return", requireAuth, requireRole(...RECIPIENT_ROLES), asyncRoute(async (req, res) => {
  const distribution = await recordReturn(req.user, actionSchema.parse(req.body));
  res.status(201).json({ distribution });
}));

router.post("/close-day", requireAuth, requireRole("SUPERVISOR"), asyncRoute(async (req, res) => {
  const { date } = z.object({ date: z.string().optional() }).parse(req.body ?? {});
  res.json(await closeDay(date));
}));

export default router;
