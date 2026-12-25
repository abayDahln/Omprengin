import { createHash, randomBytes } from "node:crypto";
import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { env } from "../config/env.js";
import { AppError } from "./errors.js";

const PUBLIC_PREFIX = "/uploads/menus/";
const MENU_DIR = path.join(env.uploadDir, "menus");
const FILE_NAME = /^[a-f0-9]{32}\.webp$/;
const ACCEPTED_FORMATS = new Set(["jpeg", "png", "webp"]);

sharp.cache(false);

async function encodeMenuImage(buffer) {
  try {
    const image = sharp(buffer, { limitInputPixels: 50_000_000 });
    const { format } = await image.metadata();
    if (!ACCEPTED_FORMATS.has(format)) throw new Error("unsupported format");
    return await image
      .rotate()
      .resize({ width: 1200, height: 1200, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 80 })
      .toBuffer();
  } catch {
    throw new AppError(400, "The file is not a valid JPEG, PNG, or WebP image.");
  }
}

export async function saveMenuImage(buffer) {
  const output = await encodeMenuImage(buffer);
  const fileName = `${randomBytes(16).toString("hex")}.webp`;
  await mkdir(MENU_DIR, { recursive: true });
  await writeFile(path.join(MENU_DIR, fileName), output, { flag: "wx" });
  return PUBLIC_PREFIX + fileName;
}

export async function saveSeedMenuImage(buffer) {
  const output = await encodeMenuImage(buffer);
  const fileName = `${createHash("sha256").update(buffer).digest("hex").slice(0, 32)}.webp`;
  await mkdir(MENU_DIR, { recursive: true });
  await writeFile(path.join(MENU_DIR, fileName), output);
  return PUBLIC_PREFIX + fileName;
}

export async function removeMenuImage(publicPath) {
  if (!publicPath?.startsWith(PUBLIC_PREFIX)) return;
  const fileName = publicPath.slice(PUBLIC_PREFIX.length);
  if (!FILE_NAME.test(fileName)) return;
  try {
    await rm(path.join(MENU_DIR, fileName), { force: true });
  } catch (error) {
    console.error("Failed to delete menu image", publicPath, error);
  }
}
