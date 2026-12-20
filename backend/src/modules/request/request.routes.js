import { Router } from "express";
import { z } from "zod";
import { requireAuth, requireRole } from "../../middleware/auth.js";
import { parseDateOnly } from "../../utils/date.js";
import { asyncRoute } from "../../utils/errors.js";
import {
  approveRequest,
  createRequest,
  listClassRequests,
  listMyRequests,
  listStaffRequests,
  rejectRequest,
} from "./request.service.js";

const router = Router();
const idParams = z.object({ id: z.coerce.number().int().positive() });

const createSchema = z.object({
  // Opaque credential: validated against the stored hash, no client-side format assumed.
  qr_token: z.string().trim().min(1).max(128),
  type: z.enum(["PICKUP", "RETURN"]),
  quantity: z.coerce.number().int().positive().max(10_000).default(1),
  requester_id: z.coerce.number().int().positive().optional(),
  class_id: z.coerce.number().int().positive().optional(),
});

const listQuery = z.object({
  status: z.enum(["PENDING", "APPROVED", "REJECTED"]).optional(),
  type: z.enum(["PICKUP", "RETURN"]).optional(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  limit: z.coerce.number().int().min(1).max(500).default(100),
}).transform((value) => ({
  ...value,
  date: value.date ? parseDateOnly(value.date) : undefined,
}));

router.post("/", requireAuth, requireRole("SISWA", "STAFF_SEKOLAH"), asyncRoute(async (req, res) => {
  const result = await createRequest(req.user, createSchema.parse(req.body));
  res.status(201).json(result);
}));

router.get("/", requireAuth, requireRole("STAFF_SEKOLAH"), asyncRoute(async (req, res) => {
  res.json(await listStaffRequests(req.user, listQuery.parse(req.query)));
}));

router.get("/mine", requireAuth, requireRole("SISWA", "STAFF_SEKOLAH"), asyncRoute(async (req, res) => {
  res.json(await listMyRequests(req.user, listQuery.parse(req.query)));
}));

router.get("/class", requireAuth, requireRole("SISWA"), asyncRoute(async (req, res) => {
  res.json(await listClassRequests(req.user, listQuery.parse(req.query)));
}));

router.post("/:id/approve", requireAuth, requireRole("STAFF_SEKOLAH"), asyncRoute(async (req, res) => {
  const { id } = idParams.parse(req.params);
  res.json(await approveRequest(req.user, id));
}));

router.post("/:id/reject", requireAuth, requireRole("STAFF_SEKOLAH"), asyncRoute(async (req, res) => {
  const { id } = idParams.parse(req.params);
  const { reason } = z.object({ reason: z.string().trim().min(1).max(500) }).parse(req.body);
  res.json(await rejectRequest(req.user, id, reason));
}));

export default router;
