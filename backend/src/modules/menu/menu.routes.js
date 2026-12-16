import { Router } from "express";
import multer from "multer";
import { z } from "zod";
import { requireAuth, requireRole } from "../../middleware/auth.js";
import { AppError, asyncRoute } from "../../utils/errors.js";
import { LOGISTICS_STATUS_KEYS } from "../../utils/domain.js";
import {
  deleteMenu,
  deleteMenuImage,
  getMenuByDate,
  getTodayMenu,
  listMenus,
  updateMenuLogistics,
  uploadMenuImage,
  upsertMenu,
} from "./menu.service.js";

const router = Router();
const idParams = z.object({ id: z.coerce.number().int().positive() });

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
// Memory storage: the file is re-encoded by sharp before anything touches the disk.
// The MIME check is only a cheap first filter; sharp verifies the real content.
const imageUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_IMAGE_BYTES, files: 1, fields: 0 },
  fileFilter: (_req, file, cb) => cb(null, ["image/jpeg", "image/png", "image/webp"].includes(file.mimetype)),
}).single("image");

const menuSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  menu_items: z.array(z.string().trim().min(1).max(120)).min(1).max(30),
  total_produced: z.coerce.number().int().nonnegative().max(1_000_000),
  calories: z.coerce.number().nonnegative().max(999_999),
  protein: z.coerce.number().nonnegative().max(999_999),
  carbohydrates: z.coerce.number().nonnegative().max(999_999),
  fat: z.coerce.number().nonnegative().max(999_999),
  fiber: z.coerce.number().nonnegative().max(999_999),
  safe_until: z.iso.datetime({ offset: true }),
  image_url: z.url().max(2000).nullable().optional(),
  logistics_status: z.enum(LOGISTICS_STATUS_KEYS).optional(),
});

router.get("/today", asyncRoute(async (_req, res) => {
  res.json({ menu: await getTodayMenu() });
}));

router.get("/history", requireAuth, requireRole("ADMIN_DAPUR"), asyncRoute(async (req, res) => {
  const dateField = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional();
  const { from, to, limit } = z.object({
    from: dateField,
    to: dateField,
    limit: z.coerce.number().int().min(1).max(100).default(30),
  }).parse(req.query);
  res.json({ menus: await listMenus({ from, to, limit }) });
}));

router.get("/", requireAuth, requireRole("ADMIN_DAPUR"), asyncRoute(async (req, res) => {
  const { date } = z.object({ date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) }).parse(req.query);
  res.json({ menu: await getMenuByDate(date) });
}));

router.post("/", requireAuth, requireRole("ADMIN_DAPUR"), asyncRoute(async (req, res) => {
  res.json({ menu: await upsertMenu(menuSchema.parse(req.body), req.user.id) });
}));

router.patch("/:id/logistics", requireAuth, requireRole("ADMIN_DAPUR"), asyncRoute(async (req, res) => {
  const { id } = idParams.parse(req.params);
  const { logistics_status: status } = z.object({ logistics_status: z.enum(LOGISTICS_STATUS_KEYS) }).parse(req.body);
  res.json({ menu: await updateMenuLogistics(id, status) });
}));

router.post("/:id/image", requireAuth, requireRole("ADMIN_DAPUR"), imageUpload, asyncRoute(async (req, res) => {
  const { id } = idParams.parse(req.params);
  if (!req.file) throw new AppError(400, "Send a JPEG, PNG, or WebP file in the \"image\" form field.");
  res.json({ menu: await uploadMenuImage(id, req.file.buffer) });
}));

router.delete("/:id/image", requireAuth, requireRole("ADMIN_DAPUR"), asyncRoute(async (req, res) => {
  const { id } = idParams.parse(req.params);
  res.json({ menu: await deleteMenuImage(id) });
}));

router.delete("/:id", requireAuth, requireRole("ADMIN_DAPUR"), asyncRoute(async (req, res) => {
  const { id } = idParams.parse(req.params);
  await deleteMenu(id);
  res.status(204).end();
}));

export default router;
