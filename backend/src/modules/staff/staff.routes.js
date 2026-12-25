import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../config/database.js";
import { requireAuth, requireRole } from "../../middleware/auth.js";
import { asyncRoute } from "../../utils/errors.js";

const router = Router();

const STAFF_SELECT = {
  id: true,
  name: true,
  username: true,
  email: true,
  role: true,
};

router.get("/", requireAuth, requireRole("STAFF_SEKOLAH"), asyncRoute(async (req, res) => {
  const query = z.object({
    q: z.string().trim().max(100).optional(),
    limit: z.coerce.number().int().min(1).max(500).default(100),
    offset: z.coerce.number().int().min(0).default(0),
  }).parse(req.query);

  const where = {
    role: "STAFF_SEKOLAH",
    ...(query.q ? {
      OR: [
        { name: { contains: query.q, mode: "insensitive" } },
        { username: { contains: query.q, mode: "insensitive" } },
        { email: { contains: query.q, mode: "insensitive" } },
      ],
    } : {}),
  };

  const [staff, total] = await prisma.$transaction([
    prisma.user.findMany({
      where,
      orderBy: { name: "asc" },
      select: STAFF_SELECT,
      take: query.limit,
      skip: query.offset,
    }),
    prisma.user.count({ where }),
  ]);
  res.json({ staff, total });
}));

export default router;
