import { prisma } from "../../config/database.js";
import { AppError } from "../../utils/errors.js";
import { jakartaStartOfDay, jakartaToday, parseDateOnly } from "../../utils/date.js";
import { LOGISTICS_STATUS, serializeMenu } from "../../utils/domain.js";
import { removeMenuImage, saveMenuImage } from "../../utils/menu-images.js";
import { notifyRequestsChanged } from "../request/request-events.js";
import { closeTransactions } from "./transaction-window.js";

const MENU_FIELDS = {
  id: true, date: true, menuItems: true, totalProduced: true, calories: true,
  protein: true, carbohydrates: true, fat: true, fiber: true, safeUntil: true, imageUrl: true,
  logisticsStatus: true,
};

export async function getMenuByDate(dateInput) {
  const menu = await prisma.dailyMenu.findFirst({
    where: { date: parseDateOnly(dateInput), deletedAt: null },
    select: MENU_FIELDS,
  });
  if (!menu) throw new AppError(404, "No menu exists for that date.");
  return serializeMenu(menu);
}

export async function getTodayMenu() {
  const menu = await prisma.dailyMenu.findFirst({
    where: { date: parseDateOnly(jakartaToday()), deletedAt: null },
    select: MENU_FIELDS,
  });
  if (!menu) throw new AppError(404, "Today's menu is not available yet.");
  return serializeMenu(menu);
}

export async function listMenus({ from, to, limit }) {
  const where = {
    deletedAt: null,
    ...(from || to
      ? {
          date: {
            ...(from ? { gte: parseDateOnly(from) } : {}),
            ...(to ? { lte: parseDateOnly(to) } : {}),
          },
        }
      : {}),
  };

  const menus = await prisma.dailyMenu.findMany({
    where,
    orderBy: { date: "desc" },
    take: limit,
    select: MENU_FIELDS,
  });
  return menus.map(serializeMenu);
}

export async function upsertMenu(input, userId) {
  const date = parseDateOnly(input.date);
  const safeUntil = new Date(input.safe_until);
  if (safeUntil <= jakartaStartOfDay(input.date)) {
    throw new AppError(400, "safe_until must be later than the start of the menu date in Asia/Jakarta.");
  }

  const values = {
    menuItems: input.menu_items,
    totalProduced: input.total_produced,
    calories: input.calories,
    protein: input.protein,
    carbohydrates: input.carbohydrates,
    fat: input.fat,
    fiber: input.fiber,
    safeUntil,
  };
  if (input.image_url !== undefined) values.imageUrl = input.image_url;
  const logisticsStatus = input.logistics_status && LOGISTICS_STATUS[input.logistics_status];

  const { menu, previousImage } = await prisma.$transaction(async (tx) => {
    const [existing] = await tx.$queryRaw`SELECT id FROM daily_menus WHERE date = ${date}::date FOR UPDATE`;
    if (existing) {
      const aggregate = await tx.distribution.aggregate({
        where: { date },
        _sum: { totalPickedUp: true },
      });
      const pickedUp = aggregate._sum.totalPickedUp ?? 0;
      if (input.total_produced < pickedUp) {
        throw new AppError(409, `total_produced cannot be lower than the ${pickedUp} portions already picked up.`);
      }
    }

    const previous = input.image_url !== undefined
      ? await tx.dailyMenu.findUnique({ where: { date }, select: { imageUrl: true } })
      : null;
    const saved = await tx.dailyMenu.upsert({
      where: { date },
      create: { ...values, createdBy: userId, date, logisticsStatus: logisticsStatus ?? "NO_ACTIVITY" },
      update: { ...values, deletedAt: null, ...(logisticsStatus ? { logisticsStatus } : {}) },
      select: MENU_FIELDS,
    });
    if (saved.logisticsStatus !== "ARRIVED") await closeTransactions(tx, date);
    return { menu: saved, previousImage: previous?.imageUrl };
  });
  if (menu.logisticsStatus !== "ARRIVED") notifyRequestsChanged();
  if (previousImage !== menu.imageUrl) await removeMenuImage(previousImage);
  return serializeMenu(menu);
}

export async function updateMenuLogistics(id, status) {
  const next = LOGISTICS_STATUS[status];
  const menu = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM daily_menus WHERE id = ${id} FOR UPDATE`;
    const updated = await tx.dailyMenu.update({
      where: { id },
      data: { logisticsStatus: next },
      select: MENU_FIELDS,
    });
    if (next !== "ARRIVED") await closeTransactions(tx, updated.date);
    return updated;
  });
  if (next !== "ARRIVED") notifyRequestsChanged();
  return serializeMenu(menu);
}

export async function uploadMenuImage(id, buffer) {
  const imageUrl = await saveMenuImage(buffer);

  let result;
  try {
    result = await setMenuImage(id, imageUrl);
  } catch (error) {
    await removeMenuImage(imageUrl);
    throw error;
  }
  await removeMenuImage(result.previousImage);
  return serializeMenu(result.menu);
}

export async function deleteMenuImage(id) {
  const { menu, previousImage } = await setMenuImage(id, null);
  await removeMenuImage(previousImage);
  return serializeMenu(menu);
}

export async function deleteMenu(id) {
  await prisma.dailyMenu.update({ where: { id }, data: { deletedAt: new Date() } });
}

async function setMenuImage(id, imageUrl) {
  return prisma.$transaction(async (tx) => {
    const [row] = await tx.$queryRaw`SELECT image_url FROM daily_menus WHERE id = ${id} FOR UPDATE`;
    if (!row) throw new AppError(404, "Menu not found.");
    const menu = await tx.dailyMenu.update({ where: { id }, data: { imageUrl }, select: MENU_FIELDS });
    return { menu, previousImage: row.image_url };
  });
}
