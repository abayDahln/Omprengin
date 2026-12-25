import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { prisma } from "../config/database.js";
import { hashPassword } from "../utils/password.js";
import { saveSeedMenuImage } from "../utils/menu-images.js";
import { CLASS_DEFS, CLASS_CAPACITY, MENU_DEFS, MENU_DATES, TOTAL_PRODUCED, TODAY, TODAY_MENU_INDEX } from "./data/menu-data.mjs";
import { ADMIN, DEMO_PASSWORD } from "./data/user-data.mjs";

const TODAY_INDEX = MENU_DATES.indexOf(TODAY);
const SEED_MENU_DIR = fileURLToPath(new URL("../../seed-assets/menus/", import.meta.url));

function utcDate(iso) {
  return new Date(Date.UTC(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10))));
}

async function ensureAdmin() {
  const existing = await prisma.user.findFirst({ where: { role: "ADMIN_DAPUR" } });
  if (existing) return existing;
  return prisma.user.create({
    data: {
      name: ADMIN.name,
      username: ADMIN.username,
      email: ADMIN.email,
      passwordHash: await hashPassword(DEMO_PASSWORD),
      role: "ADMIN_DAPUR",
    },
  });
}

async function ensureClasses() {
  let created = 0, existed = 0;
  for (const name of CLASS_DEFS) {
    const found = await prisma.class.findFirst({ where: { name } });
    if (found) { existed++; continue; }
    await prisma.class.create({ data: { name, studentCapacity: CLASS_CAPACITY } });
    created++;
  }
  return { created, existed };
}

async function seedMenuImage(def) {
  if (!def.image) return null;
  let buffer;
  try {
    buffer = await readFile(path.join(SEED_MENU_DIR, def.image));
  } catch {
    throw new Error(`Seed menu image "${def.image}" was not found in ${SEED_MENU_DIR}.`);
  }
  return saveSeedMenuImage(buffer);
}

async function seedMenus(adminId) {
  let created = 0, updated = 0;
  for (let i = 0; i < MENU_DATES.length; i++) {
    const iso = MENU_DATES[i];
    const menuIdx = ((i - TODAY_INDEX + TODAY_MENU_INDEX) % MENU_DEFS.length + MENU_DEFS.length) % MENU_DEFS.length;
    const def = MENU_DEFS[menuIdx];
    const date = utcDate(iso);
    const safeUntil = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), 16, 59));
    const imageUrl = await seedMenuImage(def);

    const before = await prisma.dailyMenu.findUnique({ where: { date } });
    await prisma.dailyMenu.upsert({
      where: { date },
      create: {
        createdBy: adminId,
        date,
        menuItems: def.items,
        imageUrl,
        totalProduced: TOTAL_PRODUCED,
        calories: def.calories,
        protein: def.protein,
        carbohydrates: def.carbohydrates,
        fat: def.fat,
        fiber: def.fiber,
        safeUntil,
        logisticsStatus: iso < TODAY ? "CONTAINERS_RETURNED" : "NO_ACTIVITY",
        deletedAt: null,
      },
      update: {
        menuItems: def.items,
        imageUrl,
        totalProduced: TOTAL_PRODUCED,
        calories: def.calories,
        protein: def.protein,
        carbohydrates: def.carbohydrates,
        fat: def.fat,
        fiber: def.fiber,
        safeUntil,
        deletedAt: null,
      },
    });
    if (before) updated++; else created++;
  }
  return { created, updated };
}

(async () => {
  console.log("=== Seed menu Omprengin ===");
  console.log("Hari ini: " + TODAY + " | kelas: " + CLASS_DEFS.length + " | porsi/hari: " + TOTAL_PRODUCED);

  const admin = await ensureAdmin();
  console.log("Admin: " + (admin.username || admin.name) + " (id " + admin.id + ")");

  const classes = await ensureClasses();
  console.log("Kelas: " + classes.created + " dibuat, " + classes.existed + " sudah ada");

  const menus = await seedMenus(admin.id);
  console.log("Menu: " + menus.created + " dibuat, " + menus.updated + " diperbarui");

  const total = await prisma.dailyMenu.count();
  const sample = await prisma.dailyMenu.findMany({ orderBy: { date: "asc" }, select: { date: true, menuItems: true, totalProduced: true } });
  console.log("\nDaftar menu (" + total + "):");
  for (const m of sample) {
    console.log("  " + String(m.date).slice(0, 10) + "  " + String(m.totalProduced).padStart(3) + " porsi  " + m.menuItems.join(", "));
  }

  console.log("\nAkun demo (password semua: " + DEMO_PASSWORD + ")");
  console.log("  ADMIN_DAPUR  admin / admin@omprengin.local");

  await prisma.$disconnect();
})();
