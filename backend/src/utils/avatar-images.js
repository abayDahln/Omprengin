import { randomBytes } from "node:crypto";
import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { env } from "../config/env.js";
import { AppError } from "./errors.js";

/** Public URL prefix; app.js serves env.uploadDir under /uploads. */
const PUBLIC_PREFIX = "/uploads/avatars/";
const AVATAR_DIR = path.join(env.uploadDir, "avatars");
const FILE_NAME = /^[a-f0-9]{32}\.webp$/;
const ACCEPTED_FORMATS = new Set(["jpeg", "png", "webp"]);

sharp.cache(false);

/**
 * Re-encodes a profile photo to a square WebP, dropping EXIF metadata. The square
 * crop keeps the avatar predictable on every surface, from the top bar to the profile.
 */
export async function saveAvatarImage(buffer) {
  let output;
  try {
    const image = sharp(buffer, { limitInputPixels: 50_000_000 });
    const { format } = await image.metadata();
    if (!ACCEPTED_FORMATS.has(format)) throw new Error("unsupported format");
    output = await image
      .rotate()
      .resize({ width: 512, height: 512, fit: "cover" })
      .webp({ quality: 82 })
      .toBuffer();
  } catch {
    throw new AppError(400, "The file is not a valid JPEG, PNG, or WebP image.");
  }

  const fileName = `${randomBytes(16).toString("hex")}.webp`;
  await mkdir(AVATAR_DIR, { recursive: true });
  await writeFile(path.join(AVATAR_DIR, fileName), output, { flag: "wx" });
  return PUBLIC_PREFIX + fileName;
}

/** Deletes a stored avatar. Ignores external URLs, unknown names, and missing files. */
export async function removeAvatarImage(publicPath) {
  if (!publicPath?.startsWith(PUBLIC_PREFIX)) return;
  const fileName = publicPath.slice(PUBLIC_PREFIX.length);
  if (!FILE_NAME.test(fileName)) return;
  try {
    await rm(path.join(AVATAR_DIR, fileName), { force: true });
  } catch (error) {
    console.error("Failed to delete avatar image", publicPath, error);
  }
}
