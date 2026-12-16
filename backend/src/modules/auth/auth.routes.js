import { Router } from "express";
import multer from "multer";
import { z } from "zod";
import { requireAuth } from "../../middleware/auth.js";
import { loginIpLimiter, loginLimiter, registerLimiter } from "../../middleware/rate-limit.js";
import { AppError, asyncRoute } from "../../utils/errors.js";
import { emailField, nullableEmailField, usernameField } from "../../utils/identity.js";
import { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH } from "../../utils/password.js";
import { changePassword, deleteAvatar, getProfile, loginUser, logoutUser, registerStudent, updateAvatar, updateProfile } from "./auth.service.js";

const router = Router();

const MAX_AVATAR_BYTES = 5 * 1024 * 1024;
const avatarUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_AVATAR_BYTES, files: 1, fields: 0 },
  fileFilter: (_req, file, cb) => cb(null, ["image/jpeg", "image/png", "image/webp"].includes(file.mimetype)),
}).single("image");

// Login and registration responses contain a bearer token.
router.use((_req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});

const registerSchema = z.object({
  name: z.string().trim().min(2).max(160),
  username: usernameField,
  password: z.string().min(PASSWORD_MIN_LENGTH).max(PASSWORD_MAX_LENGTH),
  class_id: z.coerce.number().int().positive(),
});

const loginSchema = z.object({
  // One field for both identifiers keeps the login form simple: username or email.
  identifier: z.string().trim().toLowerCase().min(1).max(254).optional(),
  username: usernameField.optional(),
  email: emailField.optional(),
  password: z.string().min(1).max(PASSWORD_MAX_LENGTH),
}).superRefine((value, ctx) => {
  const identifiers = [value.identifier, value.username, value.email].filter((item) => item !== undefined);
  if (identifiers.length === 0) {
    ctx.addIssue({ code: "custom", path: ["identifier"], message: "Send a username or email." });
  }
  if (identifiers.length > 1) {
    ctx.addIssue({ code: "custom", path: ["identifier"], message: "Send only one of identifier, username, or email." });
  }
});

const changePasswordSchema = z.object({
  current_password: z.string().min(1).max(PASSWORD_MAX_LENGTH),
  new_password: z.string().min(PASSWORD_MIN_LENGTH).max(PASSWORD_MAX_LENGTH),
});

const updateProfileSchema = z.object({
  name: z.string().trim().min(2).max(160).optional(),
  username: usernameField.optional(),
  email: nullableEmailField,
}).refine(
  (value) => value.name !== undefined || value.username !== undefined || value.email !== undefined,
  "Send a name, username, or email to update.",
);

router.post("/register", registerLimiter, asyncRoute(async (req, res) => {
  res.status(201).json(await registerStudent(registerSchema.parse(req.body)));
}));

router.post("/login", loginIpLimiter, loginLimiter, asyncRoute(async (req, res) => {
  const input = loginSchema.parse(req.body);
  res.json(await loginUser({
    identifier: input.identifier ?? input.username ?? input.email,
    password: input.password,
  }));
}));

router.get("/me", requireAuth, asyncRoute(async (req, res) => {
  res.json(await getProfile(req.user.id));
}));

router.patch("/me", requireAuth, asyncRoute(async (req, res) => {
  res.json(await updateProfile(req.user.id, updateProfileSchema.parse(req.body)));
}));

router.post("/me/avatar", requireAuth, avatarUpload, asyncRoute(async (req, res) => {
  if (!req.file) throw new AppError(400, "Send a JPEG, PNG, or WebP file in the \"image\" form field.");
  res.json(await updateAvatar(req.user.id, req.file.buffer));
}));

router.delete("/me/avatar", requireAuth, asyncRoute(async (req, res) => {
  res.json(await deleteAvatar(req.user.id));
}));

router.post("/change-password", requireAuth, asyncRoute(async (req, res) => {
  res.json(await changePassword(req.user.id, changePasswordSchema.parse(req.body)));
}));

router.post("/logout", requireAuth, asyncRoute(async (req, res) => {
  await logoutUser(req.user.id);
  res.status(204).end();
}));

export default router;
