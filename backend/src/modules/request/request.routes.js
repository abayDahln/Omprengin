import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../config/database.js";
import { requireAuth, requireRole } from "../../middleware/auth.js";
import { parseDateOnly, todayDate } from "../../utils/date.js";
import { asyncRoute } from "../../utils/errors.js";
import { expireStaleRequests } from "../menu/transaction-window.js";
import { subscribeRequestsChanged } from "./request-events.js";
import {
  approveRequest,
  countStaffPendingRequests,
  createRequest,
  getStaffPendingCount,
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
  status: z.enum(["PENDING", "APPROVED", "REJECTED", "EXPIRED"]).optional(),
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

// Lightweight count for the navigation badge; the full list stays on /.
router.get("/pending-count", requireAuth, requireRole("STAFF_SEKOLAH"), asyncRoute(async (req, res) => {
  res.set("Cache-Control", "no-store");
  res.json({ count: await getStaffPendingCount(req.user) });
}));

// Streams only the pending count so the badge updates without refetching the queue.
router.get("/pending-count/stream", requireAuth, requireRole("STAFF_SEKOLAH"), (req, res) => {
  res.status(200);
  res.set({
    "Content-Type": "text/event-stream; charset=utf-8",
    "Cache-Control": "no-cache, no-transform",
    Connection: "keep-alive",
    "X-Accel-Buffering": "no",
  });
  res.flushHeaders();

  const user = req.user;
  let closed = false;
  let expiryTimer = null;
  let refreshing = false;
  let refreshAgain = false;

  const write = (chunk) => {
    if (!closed && !res.writableEnded) res.write(chunk);
  };

  const scheduleNextExpiry = async () => {
    if (closed) return;
    if (expiryTimer) {
      clearTimeout(expiryTimer);
      expiryTimer = null;
    }
    const next = await prisma.distributionRequest.findFirst({
      where: {
        status: "PENDING",
        qrSession: { generatedBy: user.id, date: todayDate(), expiresAt: { gt: new Date() } },
      },
      orderBy: { qrSession: { expiresAt: "asc" } },
      select: { qrSession: { select: { expiresAt: true } } },
    });
    if (closed || !next) return;
    // Wake just after the deadline so the expired request leaves the badge on time.
    const delay = Math.max(50, next.qrSession.expiresAt.getTime() - Date.now() + 50);
    expiryTimer = setTimeout(() => { void refresh(); }, delay);
  };

  async function refresh() {
    if (closed) return;
    if (refreshing) {
      refreshAgain = true;
      return;
    }
    refreshing = true;
    try {
      await expireStaleRequests(prisma);
      write(`data: ${await countStaffPendingRequests(user)}\n\n`);
      await scheduleNextExpiry();
    } catch {
      // Keep the stream open; the next event or heartbeat can retry.
    } finally {
      refreshing = false;
      if (refreshAgain && !closed) {
        refreshAgain = false;
        void refresh();
      }
    }
  }

  const unsubscribe = subscribeRequestsChanged(() => { void refresh(); });
  const heartbeat = setInterval(() => write(": ping\n\n"), 25_000);

  const cleanup = () => {
    if (closed) return;
    closed = true;
    unsubscribe();
    if (expiryTimer) clearTimeout(expiryTimer);
    clearInterval(heartbeat);
    if (!res.writableEnded) res.end();
  };

  req.on("close", cleanup);
  res.on("error", cleanup);
  void refresh();
});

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
