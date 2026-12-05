import { randomBytes } from "node:crypto";
import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { env } from "../config/env.js";
import { AppError } from "./errors.js";

/** Public URL prefix; app.js serves env.uploadDir under /uploads. */
const PUBLIC_PREFIX = "/uploads/menus/";
const MENU_DIR = path.join(env.uploadDir, "menus");
const FILE_NAME = /^[a-f0-9]{32}\.webp$/;
const ACCEPTED_FORMATS = new Set(["jpeg", "png", "webp"]);

// A small server should not keep decoded images in memory between requests.
sharp.cache(false);

/**
 * Validates the real image content (not the client's MIME type), re-encodes it to a
 * bounded WebP without metadata (EXIF/GPS is dropped), and writes it under a random name.
 * Returns the public path to store in DailyMenu.imageUrl.
 */
export async function saveMenuImage(buffer) {
  let output;
  try {
    // limitInputPixels guards against decompression bombs (tiny file, huge dimensions).
    const image = sharp(buffer, { limitInputPixels: 50_000_000 });
    const { format } = await image.metadata();
    if (!ACCEPTED_FORMATS.has(format)) throw new Error("unsupported format");
    output = await image
      .rotate() // apply EXIF orientation before metadata is stripped
      .resize({ width: 1200, height: 1200, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 80 })
      .toBuffer();
  } catch {
    throw new AppError(400, "The file is not a valid JPEG, PNG, or WebP image.");
  }

  const fileName = `${randomBytes(16).toString("hex")}.webp`;
  await mkdir(MENU_DIR, { recursive: true });
  await writeFile(path.join(MENU_DIR, fileName), output, { flag: "wx" });
  return PUBLIC_PREFIX + fileName;
}

/** Deletes a stored menu image. Ignores external URLs, unknown names, and missing files. */
export async function removeMenuImage(publicPath) {
  if (!publicPath?.startsWith(PUBLIC_PREFIX)) return;
  const fileName = publicPath.slice(PUBLIC_PREFIX.length);
  if (!FILE_NAME.test(fileName)) return;
  try {
    await rm(path.join(MENU_DIR, fileName), { force: true });
  } catch (error) {
    // The database is already correct; an orphaned file is harmless, so only log it.
    console.error("Failed to delete menu image", publicPath, error);
  }
}
