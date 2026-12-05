import { Router } from "express";
import { z } from "zod";
import { requireAuth } from "../../middleware/auth.js";
import { loginLimiter, registerLimiter } from "../../middleware/rate-limit.js";
import { asyncRoute } from "../../utils/errors.js";
import { PUBLIC_ROLES, loginUser, registerUser } from "./auth.service.js";

const router = Router();

const emailField = z.string().trim().toLowerCase().pipe(z.email()).pipe(z.string().max(254));

const registerSchema = z.object({
  name: z.string().trim().min(2).max(160),
  email: emailField,
  password: z.string().min(8).max(200),
  role: z.enum(Object.keys(PUBLIC_ROLES)).default("student"),
  class_id: z.coerce.number().int().positive().optional(),
}).superRefine((value, ctx) => {
  if (value.role === "student" && !value.class_id) {
    ctx.addIssue({ code: "custom", path: ["class_id"], message: "class_id is required for students." });
  }
  if (value.role !== "student" && value.class_id) {
    ctx.addIssue({ code: "custom", path: ["class_id"], message: "Teachers and staff do not belong to a class." });
  }
});

const loginSchema = z.object({
  email: emailField,
  password: z.string().min(1).max(200),
});

router.post("/register", registerLimiter, asyncRoute(async (req, res) => {
  res.status(201).json(await registerUser(registerSchema.parse(req.body)));
}));

router.post("/login", loginLimiter, asyncRoute(async (req, res) => {
  res.json(await loginUser(loginSchema.parse(req.body)));
}));

router.get("/me", requireAuth, (req, res) => res.json({ user: req.user }));

export default router;
